const AfricasTalking = require('africastalking');

const at = AfricasTalking({
  apiKey: process.env.AT_API_KEY,
  username: process.env.AT_USERNAME || 'sandbox'
});

const sms = at.SMS;

const sendSMS = async (to, message) => {
  try {
    const result = await sms.send({
      to: Array.isArray(to) ? to : [to],
      message,
      from: process.env.AT_SENDER_ID || 'MONTO'
    });
    console.log('📱 SMS envoyé:', result);
    return result;
  } catch (err) {
    console.error('❌ Erreur SMS:', err.message);
  }
};

const smsTemplates = {
  bookingConfirmed: (driverName, cityFrom, cityTo, departAt, pickupPoint) =>
    `🌍 MONTO - Réservation confirmée !\nConducteur: ${driverName}\nTrajet: ${cityFrom} → ${cityTo}\nDépart: ${departAt}\nRDV: ${pickupPoint}`,

  parcelRegistered: (code, cityFrom, cityTo, driverName) =>
    `🌍 MONTO - Colis enregistré !\nCode de remise: ${code}\nTrajet: ${cityFrom} → ${cityTo}\nConducteur: ${driverName}\nGardez ce code précieusement.`,

  parcelDeliveryCode: (recipientName, code, senderName) =>
    `🌍 MONTO - Vous avez un colis !\nDe: ${senderName}\nCode de récupération: ${code}\nPrésentez ce code au conducteur.`,

  newBookingDriver: (passengerName, seats, cityFrom, cityTo) =>
    `🌍 MONTO - Nouvelle réservation !\n${passengerName} a réservé ${seats} place(s) sur votre trajet ${cityFrom} → ${cityTo}.`,

  accountVerified: (name) =>
    `🌍 MONTO - Bienvenue ${name} !\nVotre compte conducteur est validé. Vous pouvez maintenant proposer des trajets.`,

  tripCancelled: (cityFrom, cityTo, departAt) =>
    `🌍 MONTO - Trajet annulé\nLe trajet ${cityFrom} → ${cityTo} du ${departAt} a été annulé. Vous serez remboursé sous 24h.`
};

module.exports = { sendSMS, smsTemplates };
