import { api } from "./api.js";
import { useLoad } from "./ui.jsx";

// Small lookup lists several pages need for their selects.
export const useEventOptions = () =>
  useLoad(async () => (await api.get("festival-admin/events", { limit: 200 }))?.events || []);

export const useClubOptions = () => useLoad(async () => (await api.get("festival-admin/clubs")) || []);
