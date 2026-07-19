const prisma = require('../lib/prisma');

exports.createAlert = async (req, res) => {
  try {
    const userId = req.userId;
    const { triggerType, lat, lng } = req.body;

    const alertEvent = await prisma.alertEvent.create({
      data: {
        userId,
        triggerType: triggerType || 'MANUAL',
        status: 'ACTIVE',
      },
    });

    await prisma.locationPing.create({
      data: { alertEventId: alertEvent.id, lat, lng },
    });

    const contacts = await prisma.trustedContact.findMany({
      where: { ownerId: userId, status: 'ACCEPTED' },
    });

    // For now, log who *would* be notified — real push notifications come later
    for (const contact of contacts) {
      await prisma.contactNotification.create({
        data: { alertEventId: alertEvent.id, contactId: contact.id, status: 'SENT' },
      });
      console.log(`Would notify ${contact.name} (${contact.phone || contact.email})`);
    }

    res.status(201).json({ alertEvent, notifiedCount: contacts.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create alert' });
  }
};

exports.addLocationPing = async (req, res) => {
  try {
    const { alertEventId, lat, lng } = req.body;
    const ping = await prisma.locationPing.create({
      data: { alertEventId, lat, lng },
    });
    res.status(201).json(ping);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add location ping' });
  }
};

exports.cancelAlert = async (req, res) => {
  try {
    const { id } = req.params;
    const alertEvent = await prisma.alertEvent.update({
      where: { id },
      data: { status: 'CANCELLED', endedAt: new Date() },
    });
    res.json(alertEvent);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to cancel alert' });
  }
};