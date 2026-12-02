// Display copy for the two kinds of Mood Indigo pass.
export const PASS_TYPES = {
  day: {
    key: "day",
    name: "Day passes",
    single: "day pass",
    badge: "ENTRY PASS",
    validity: "Day 1",
    who: "Day visitors get one entry pass per festival day.",
    uploadHint: "Columns: MI number, name, photo link, day (Day 1 to Day 4). One row per person per day.",
    example: "mi_no,name,photo_url,day\nMI-12345,Asha Rao,https://res.cloudinary.com/your-cloud/image/upload/asha.jpg,Day 1",
  },
  accommodation: {
    key: "accommodation",
    name: "Accommodation passes",
    single: "accommodation pass",
    badge: "ACCOMMODATION PASS",
    validity: "All festival days · Hostel 12",
    who: "Attendees who booked accommodation get one pass valid for every festival day.",
    uploadHint: "Columns: MI number, name, photo link. Optional: hostel. No day column: the pass covers every day.",
    example: "mi_no,name,photo_url,hostel\nMI-12345,Asha Rao,https://res.cloudinary.com/your-cloud/image/upload/asha.jpg,Hostel 12",
  },
};
