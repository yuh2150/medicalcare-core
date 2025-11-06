export interface ITimeSlot {
  time: string;
  isBooked: boolean;
  bookedBy?: string; // Optional: ID của user đã book
}
