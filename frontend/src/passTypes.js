// Display copy for the two kinds of Mood Indigo pass.
export const PASS_TYPES = {
  day: {
    key: "day",
    name: "Day passes",
    single: "day pass",
    badge: "ENTRY PASS",
    validity: "Day 1",
    who: "Day visitors get one entry pass per festival day.",
    importHint: "Required columns: mi_no, full_name, email, day. Optional: college. The MI number and day must match the app exactly.",
    example: "mi_no,full_name,email,day,college\nMI-12345,Asha Rao,asha@example.com,Day 1,IIT Bombay",
  },
  accommodation: {
    key: "accommodation",
    name: "Accommodation passes",
    single: "accommodation pass",
    badge: "ACCOMMODATION PASS",
    validity: "All festival days · Hostel 12",
    who: "Attendees who booked accommodation get one pass valid for every festival day.",
    importHint: "Required columns: mi_no, full_name, email. Optional: college, booking_id, hostel. No day column: the pass covers all days.",
    example: "mi_no,full_name,email,college,booking_id,hostel\nMI-12345,Asha Rao,asha@example.com,IIT Bombay,ACC-1001,Hostel 12",
  },
};
