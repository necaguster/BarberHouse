const nodemailer = require("nodemailer");

module.exports = async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Samo POST metoda" });
  }

  const {
    barberName,
    barberEmail,
    clientName,
    clientPhone,
    service,
    wash,
    total,
    date,
    time,
    endTime,
    notes
  } = req.body;

  if (!barberName || !barberEmail || !clientName || !date || !time) {
    return res.status(400).json({ error: "Nedostaju podaci" });
  }

  // Generiši .ics fajl
  const dateClean = date.replace(/-/g, "");
  const startICS = `${dateClean}T${time.replace(":", "")}00`;
  const endICS = `${dateClean}T${endTime.replace(":", "")}00`;
  const uid = `barber-${Date.now()}-${Math.random().toString(36).substr(2, 9)}@barberhouse.com`;
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const washText = wash ? "Da" : "Ne";

  const description = [
    `Klijent: ${clientName}`,
    `Telefon: ${clientPhone}`,
    `Usluga: ${service}`,
    `Pranje kose: ${washText}`,
    `Cena: ${total} RSD`,
    notes ? `Napomena: ${notes}` : ""
  ].filter(Boolean).join("\\n");

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Barber House Kraljevo//SR",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=Europe/Belgrade:${startICS}`,
    `DTEND;TZID=Europe/Belgrade:${endICS}`,
    `SUMMARY:✂️ ${service} - ${clientName}`,
    `DESCRIPTION:${description}`,
    `LOCATION:Barber House Kraljevo`,
    `ORGANIZER;CN=Barber House:mailto:${process.env.GMAIL_USER}`,
    `ATTENDEE;RSVP=TRUE;CN=${barberName}:mailto:${barberEmail}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Termin za 30 minuta!",
    "END:VALARM",
    "BEGIN:VALARM",
    "TRIGGER:-PT120M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Termin za 2 sata!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  // Email sadržaj
  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:20px;background:#f9f9f9;border:1px solid #ddd;border-radius:12px;">
      <h2 style="text-align:center;color:#111;">✂️ Novi termin</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Klijent</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${clientName}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Telefon</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${clientPhone}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Usluga</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${service}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Pranje kose</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${washText}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Datum</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${date}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #eee;color:#777;">Vreme</td><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;">${time} - ${endTime}</td></tr>
        <tr><td style="padding:10px;color:#777;">Cena</td><td style="padding:10px;font-weight:bold;font-size:18px;">${total} RSD</td></tr>
      </table>
      ${notes ? `<p style="margin-top:15px;padding:10px;background:#fff;border-radius:8px;border:1px solid #eee;">📝 ${notes}</p>` : ""}
      <p style="text-align:center;color:#999;font-size:12px;margin-top:20px;">Barber House Kraljevo</p>
    </div>
  `;

  // Pošalji email
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS
    }
  });

  const mailOptions = {
    from: `"Barber House Kraljevo" <${process.env.GMAIL_USER}>`,
    to: barberEmail,
    subject: `✂️ Novi termin: ${service} - ${clientName} | ${date} ${time}`,
    html: htmlBody,
    icalEvent: {
      filename: "termin.ics",
      method: "REQUEST",
      content: icsContent
    }
  };

  try {
    await transporter.sendMail(mailOptions);
    return res.status(200).json({ success: true, message: "Email poslat" });
  } catch (error) {
    console.error("Greška:", error);
    return res.status(500).json({ error: "Greška pri slanju emaila", details: error.message });
  }
};