import { useAuth } from '../../auth/AuthProvider'
import { ROLE_LABEL, type Role } from '../../lib/users/permissions'

/** The role picker: only an admin may give the admin role. */
export default function RoleSelect({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  const { isAdmin } = useAuth()
  const roles: Role[] = isAdmin ? ['user', 'owner', 'admin'] : ['user', 'owner']
  return (
    <label className="field">
      <span>الدور</span>
      <select value={value} onChange={(e) => onChange(e.target.value as Role)}>
        {roles.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]}
          </option>
        ))}
      </select>
    </label>
  )
}
