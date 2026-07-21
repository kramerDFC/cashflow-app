import { getUserFromRequest, json } from "../../utils/auth.js";

export async function onRequestGet({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) {
    return json({ user: null }, 200);
  }
  return json({ user }, 200);
}
