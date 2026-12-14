import AdminCabinet from '../cabinets/Admin'
import LibrarianCabinet from '../cabinets/Librarian'
import StudentCabinet from '../cabinets/Student'
import TeacherCabinet from '../cabinets/Teacher'
import { Loader, LoginPrompt } from '../components/ui'
import { useApp } from '../lib/store'

export default function Cabinet() {
  const { profile, ready } = useApp()
  if (!ready) return <Loader />
  if (!profile) return <LoginPrompt text="Жеке кабинетке кіру үшін логин мен құпиясөзді енгізіңіз." />
  if (profile.role === 'admin') return <AdminCabinet />
  if (profile.role === 'librarian') return <LibrarianCabinet />
  if (profile.role === 'teacher') return <TeacherCabinet />
  return <StudentCabinet />
}
