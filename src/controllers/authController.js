const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

exports.register = async (req, res) => {
  try {
    console.log('REGISTER ATTEMPT:', req.body);
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const phone = req.body.phone?.trim();
    const { password } = req.body;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existing) {
      return res.status(400).json({ error: 'Email or phone already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, phone, passwordHash },
    });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

exports.login = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const { password } = req.body;
    console.log('LOGIN ATTEMPT — email received:', JSON.stringify(email));

    const user = await prisma.user.findUnique({ where: { email } });
    console.log('USER FOUND IN DB:', user ? user.email : 'NONE');

    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    console.log('PASSWORD MATCH:', valid);

    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.savePushToken = async (req, res) => {
  try {
    const userId = req.userId;
    const { pushToken } = req.body;
    await prisma.user.update({ where: { id: userId }, data: { pushToken } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save push token' });
  }
};

exports.setPins = async (req, res) => {
  try {
    const userId = req.userId;
    const { unlockPin, duressPin } = req.body;

    if (!unlockPin || !duressPin) {
      return res.status(400).json({ error: 'Both PINs are required' });
    }
    if (unlockPin === duressPin) {
      return res.status(400).json({ error: 'Duress PIN must be different from your unlock PIN' });
    }

    const unlockPinHash = await bcrypt.hash(unlockPin, 10);
    const duressPinHash = await bcrypt.hash(duressPin, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { unlockPin: unlockPinHash, duressPin: duressPinHash },
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to set PINs' });
  }
};

exports.verifyPin = async (req, res) => {
  try {
    const userId = req.userId;
    const { pin } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user.unlockPin || !user.duressPin) {
      return res.status(400).json({ error: 'PINs not set up yet' });
    }

    const isDuress = await bcrypt.compare(pin, user.duressPin);
    if (isDuress) {
      // Silently fire a real alert — client will NOT be told this is what happened
      const alertEvent = await prisma.alertEvent.create({
        data: { userId, triggerType: 'DURESS_PIN', status: 'ACTIVE' },
      });
      const contacts = await prisma.trustedContact.findMany({
        where: { ownerId: userId, status: 'ACCEPTED' },
      });
      for (const contact of contacts) {
        await prisma.contactNotification.create({
          data: { alertEventId: alertEvent.id, contactId: contact.id, status: 'SENT' },
        });
      }
      return res.json({ unlocked: true }); // identical response shape to a normal unlock
    }

    const isNormal = await bcrypt.compare(pin, user.unlockPin);
    if (isNormal) {
      return res.json({ unlocked: true });
    }

    return res.status(401).json({ unlocked: false, error: 'Incorrect PIN' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to verify PIN' });
  }

};

exports.getPinStatus = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const pinsSet = !!(user.unlockPin && user.duressPin);
    res.json({ pinsSet });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to check PIN status' });
  }
};