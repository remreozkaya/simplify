import ProfilePage from "@/components/profile/ProfilePage";
import { requireUser } from "@/lib/auth/session";

export default async function ProfileRoute() {
  await requireUser("/profile");
  return <ProfilePage />;
}
