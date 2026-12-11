import 'dotenv/config';
import { app } from './app';

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Event Ticket Booking API listening on port ${port}`);
});
