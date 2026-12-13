import nodemailer from 'nodemailer';
import { prisma } from './prisma';

export async function sendTicketEmail(bookingId: string): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true, user: true, seats: true },
  });
  if (!booking) return;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM ?? 'ClaimCheck <tickets@claimcheck.local>';

  const seatLabels = booking.seats
    .map((seat) => [seat.section, seat.row, seat.number].filter(Boolean).join(' / '))
    .filter(Boolean);
  const seatSummary = seatLabels.length ? `<p><strong>Seats:</strong> ${seatLabels.join(', ')}</p>` : '';
  const eventDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(booking.event.dateTime);

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#fffaf5;padding:32px;border-radius:20px;color:#2e2417">
      <h1 style="margin-top:0">Ticket confirmed</h1>
      <p>Hi ${booking.user.email},</p>
      <p>Your booking for <strong>${booking.event.name}</strong> is confirmed.</p>
      ${seatSummary}
      <p><strong>When:</strong> ${eventDate}</p>
      <p><strong>Venue:</strong> ${booking.event.venue}${booking.event.city ? `, ${booking.event.city}` : ''}</p>
      <p><strong>Tickets:</strong> ${booking.tickets}</p>
      <p><strong>Booking code:</strong> ${booking.id}</p>
      <p><strong>Amount paid:</strong> ₹${booking.totalPrice.toFixed(2)}</p>
      <p style="margin-top:24px;color:#6b5d4d">We look forward to seeing you.</p>
    </div>
  `;

  if (!host || !user || !pass) {
    console.log(`[ticketMail] SMTP not configured; ticket email for ${booking.user.email} queued but not sent.`);
    return;
  }

  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass },
  });

  await transport.sendMail({
    from,
    to: booking.user.email,
    subject: `Ticket confirmed - ${booking.event.name}`,
    text: `Ticket confirmed for ${booking.event.name}. Booking code: ${booking.id}. Tickets: ${booking.tickets}.`,
    html,
  });
}
