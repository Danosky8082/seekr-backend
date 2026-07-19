const prisma = require('../lib/prisma');

exports.addContact = async (req, res) => {
  try {
    const ownerId = req.userId;
    const { name, phone, email } = req.body;

    // Try to find an existing Seekr user matching this email or phone
    const matchedUser = await prisma.user.findFirst({
      where: {
        OR: [
          email ? { email } : undefined,
          phone ? { phone } : undefined,
        ].filter(Boolean),
      },
    });

    const contact = await prisma.trustedContact.create({
      data: {
        ownerId,
        name,
        phone,
        email,
        status: 'PENDING',
        contactUserId: matchedUser ? matchedUser.id : null,
      },
    });

    res.status(201).json({
      contact,
      matchedExistingUser: !!matchedUser,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add contact' });
  }
};

exports.getContacts = async (req, res) => {
  try {
    const ownerId = req.userId;
    const contacts = await prisma.trustedContact.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(contacts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
};

exports.deleteContact = async (req, res) => {
  try {
    const ownerId = req.userId;
    const { id } = req.params;

    const contact = await prisma.trustedContact.findUnique({ where: { id } });
    if (!contact || contact.ownerId !== ownerId) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    await prisma.trustedContact.delete({ where: { id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete contact' });
  }
};

exports.getMyInvites = async (req, res) => {
  try {
    const userId = req.userId;
    const invites = await prisma.trustedContact.findMany({
      where: { contactUserId: userId, status: 'PENDING' },
      include: { owner: { select: { name: true, email: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(invites);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invites' });
  }
};

exports.respondToInvite = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const { accept } = req.body; // true or false

    const invite = await prisma.trustedContact.findUnique({ where: { id } });
    if (!invite || invite.contactUserId !== userId) {
      return res.status(404).json({ error: 'Invite not found' });
    }

    const updated = await prisma.trustedContact.update({
      where: { id },
      data: { status: accept ? 'ACCEPTED' : 'DECLINED' },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to respond to invite' });
  }
};