import { isAdminAuthenticated } from '@/lib/admin-auth'
import { AdminLogin } from '@/components/admin/AdminLogin'
import { AdminPanel } from '@/components/admin/AdminPanel'

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated()
  return authenticated ? <AdminPanel /> : <AdminLogin />
}
