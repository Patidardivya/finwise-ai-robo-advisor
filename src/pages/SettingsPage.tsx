import { useAuth } from '@/hooks/AuthProvider'
import { USE_MOCK_API } from '@/services/apiClient'
import { useState, type FormEvent } from 'react'
import { Download, KeyRound, Lock, Monitor, Moon, Sun, Trash2 } from 'lucide-react'
import type { NotificationPreferences } from '@/types/app'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { PageHeader, PrototypeNotice } from '@/components/common/PageHeader'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { Field, Input, Select } from '@/components/common/FormField'
import { Segmented, Switch } from '@/components/common/Controls'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useToast } from '@/components/common/Toast'
import { UserAvatar } from '@/components/layout/UserAvatar'
import { CURRENCY_OPTIONS, isCurrencyCode } from '@/utils/format'
import { isValidEmail } from '@/utils/validation'

const NOTIFICATION_LABELS: Record<keyof NotificationPreferences, { label: string; description: string }> = {
  budgetAlerts: { label: 'Budget alerts', description: 'When a category reaches 85% of its monthly budget.' },
  goalReminders: { label: 'Goal milestones', description: 'When a savings goal passes 25%, 50% and 75%.' },
  weeklySummary: { label: 'Weekly summary', description: 'A short recap of income and spending every Monday.' },
  mentorTips: { label: 'Mentor tips', description: 'Occasional educational tips from the AI Money Mentor.' },
}

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6 animate-rise">
      <PageHeader title="Settings" description="Manage your profile, preferences and account." />
      <PrototypeNotice>
        In live mode, your profile and financial records are saved to your account. Theme and learning progress are browser-local.
        Notification preferences are not yet synchronized with the backend.
      </PrototypeNotice>
      <div className="grid gap-6 xl:grid-cols-2">
        <ProfileSection />
        <div className="flex flex-col gap-6">
          <PreferencesSection />
          <NotificationsSection />
        </div>
        <AccountSection />
        <PrivacySection />
      </div>
    </div>
  )
}

function ProfileSection() {
  const { profile, setProfile } = usePreferences()
  const { updateProfile } = useAuth()
  const { notify } = useToast()
  const [form, setForm] = useState(profile)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const dirty = JSON.stringify(form) !== JSON.stringify(profile)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!form.name.trim()) found.name = 'Enter your name.'
    else if (form.name.trim().length > 60) found.name = 'Keep your name under 60 characters.'
    if (!isValidEmail(form.email)) found.email = 'Enter a valid email address.'
    setErrors(found)
    if (Object.keys(found).length) return
    try {
      if (USE_MOCK_API) {
        setProfile({
          ...form,
          name: form.name.trim(),
          email: form.email.trim(),
        })
        notify('Profile saved for this session')
      } else {
        await updateProfile(form.name.trim())
        setForm({ ...form, name: form.name.trim() })
        notify('Profile saved successfully')
      }
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Unable to save profile',
        'info',
      )
    }
  }

  return (
    <Card>
      <CardHeader title="Profile" description="How you appear in FinWise AI." />
      <CardBody className="pt-0">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <UserAvatar name={form.name || profile.name} className="size-14 text-lg" />
            <div className="flex flex-col">
              <span className="font-bold">{form.name || 'Your name'}</span>
              <span className="text-sm text-muted-foreground">{form.email}</span>
            </div>
          </div>
          <Field label="Full name" error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input type="email" readOnly={!USE_MOCK_API} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setForm(profile)} disabled={!dirty}>
              Reset
            </Button>
            <Button type="submit" disabled={!dirty}>
              Save profile
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function PreferencesSection() {
  const { theme, setTheme, currency, setCurrency, themeStorageError } = usePreferences()
  return (
    <Card>
      <CardHeader title="Preferences" />
      <CardBody className="flex flex-col gap-5 pt-0">
        {themeStorageError && <p role="status" className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs leading-relaxed text-foreground">{themeStorageError}</p>}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Theme</span>
          <Segmented
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Light', icon: <Sun aria-hidden="true" /> },
              { value: 'dark', label: 'Dark', icon: <Moon aria-hidden="true" /> },
              { value: 'system', label: 'System', icon: <Monitor aria-hidden="true" /> },
            ]}
          />
        </div>
        <Field label="Currency display" hint={USE_MOCK_API ? "Demo currency display only." : "Live financial records currently support INR only."}>
          <Select
            value={currency}
            onChange={(e) => {
              if (isCurrencyCode(e.target.value)) setCurrency(e.target.value)
            }}
          >
            {CURRENCY_OPTIONS.filter((c) => USE_MOCK_API || c.code === "INR").map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
      </CardBody>
    </Card>
  )
}

function NotificationsSection() {
  const { notificationPrefs, setNotificationPrefs } = usePreferences()
  return (
    <Card>
      <CardHeader title="Notifications" description="Choose what you’d like to hear about." />
      <CardBody className="flex flex-col gap-1 pt-0">
        {(Object.keys(NOTIFICATION_LABELS) as (keyof NotificationPreferences)[]).map((key) => (
          <Switch
            key={key}
            checked={notificationPrefs[key]}
            onChange={(checked) => setNotificationPrefs({ ...notificationPrefs, [key]: checked })}
            label={NOTIFICATION_LABELS[key].label}
            description={NOTIFICATION_LABELS[key].description}
          />
        ))}
      </CardBody>
    </Card>
  )
}

function AccountSection() {
  const { notify } = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const unavailable = () => notify('Not available in this prototype', 'info')
  const rows = [
    { icon: KeyRound, title: 'Change password', description: 'Password change is not implemented yet.', action: 'Change' },
    { icon: Download, title: 'Export data', description: 'Data export is not implemented in this prototype.', action: 'Export' },
  ]
  return (
    <Card>
      <CardHeader title="Account" />
      <CardBody className="flex flex-col pt-0">
        {rows.map(({ icon: Icon, title, description, action }) => (
          <div key={title} className="flex items-center gap-4 border-b border-border py-4 first:pt-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted" aria-hidden="true">
              <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-xs text-muted-foreground">{description}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={unavailable}>
              {action}
            </Button>
          </div>
        ))}
        <div className="flex items-center gap-4 pt-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive" aria-hidden="true">
            <Trash2 className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Delete account</span>
            <span className="text-xs text-muted-foreground">Account deletion is not implemented in this prototype.</span>
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </CardBody>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete your account?"
        description="In a real app this would permanently remove your account. In this prototype, nothing will be deleted."
        confirmLabel="I understand"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          unavailable()
        }}
      />
    </Card>
  )
}

function PrivacySection() {
  return (
    <Card>
      <CardHeader title="Privacy & data" icon={<Lock />} />
      <CardBody className="flex flex-col gap-3 pt-0 text-sm leading-relaxed text-muted-foreground">
        <p>In live mode, financial records and profile details are stored in PostgreSQL. Theme and learning progress remain browser-local.</p>
        <p>There are no bank connections. Do not enter sensitive financial information in this prototype: use synthetic test data during development. Passwords are stored as hashes by the backend. The mentor uses pre-written answers in mock mode and remains unavailable until the Express integration contract is connected.</p>
        <p>The mentor provides general education only and isn’t a substitute for a qualified financial professional.</p>
      </CardBody>
    </Card>
  )
}
