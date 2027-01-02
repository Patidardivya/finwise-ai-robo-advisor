import { useAuth } from '@/hooks/AuthProvider'
import { EmailVerificationSection } from '@/components/settings/EmailVerificationSection'
import { USE_MOCK_API, request, requestNoContent, getAccessToken } from '@/services/apiClient'
import { useState, type FormEvent } from 'react'
import { Download, KeyRound, Lock, Monitor, Moon, Sun, Trash2 } from 'lucide-react'
import type { NotificationPreferences } from '@/types/app'
import { usePreferences } from '@/hooks/PreferencesProvider'
import { PageHeader, PrototypeNotice } from '@/components/common/PageHeader'
import { Card, CardBody, CardHeader } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { Field, Input, Select } from '@/components/common/FormField'
import { Segmented, Switch } from '@/components/common/Controls'

import { useToast } from '@/components/common/Toast'
import { UserAvatar } from '@/components/layout/UserAvatar'
import { CURRENCY_OPTIONS, isCurrencyCode } from '@/utils/format'
import { isValidEmail } from '@/utils/validation'
import { newPasswordError } from '../../backend/src/password-policy'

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
        In live mode, your profile and financial records are saved to your account. Learning progress is synchronized with your account.
        Theme, display currency and notification preferences are saved to your account in live mode. Notification delivery is not implemented yet.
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
  const { theme, setTheme, currency, setCurrency, settingsReady, themeStorageError } = usePreferences()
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
        <Field label="Currency display" hint={USE_MOCK_API ? "Live exchange rates require an account connection." : "Choose your preferred display currency. Original financial entries remain in INR."}>
          <Select
            value={currency}
            disabled={!settingsReady}
            onChange={(e) => {
              if (isCurrencyCode(e.target.value)) setCurrency(e.target.value)
            }}
          >
            {CURRENCY_OPTIONS.filter((c) => !USE_MOCK_API || c.code === "INR").map((c) => (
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
  const { signOut } = useAuth()

  const [mode, setMode] = useState<'export' | 'delete' | null>(null)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function resetForm() {
    setPassword('')
    setConfirmation('')
    setError(null)
    setMode(null)
  }

  function selectAction(action: 'export' | 'delete') {
    setPassword('')
    setConfirmation('')
    setError(null)
    setMode(action)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    if (!mode || pending || USE_MOCK_API) return

    setError(null)

    if (!password) {
      setError('Enter your current password.')
      return
    }

    if (mode === 'delete' && confirmation !== 'DELETE') {
      setError('Type DELETE to confirm account deletion.')
      return
    }

    const token = getAccessToken()

    if (!token) {
      setError('Please sign in again.')
      return
    }

    setPending(true)

    try {
      if (mode === 'export') {
        const data = await request<Record<string, unknown>>(
          'auth/export',
          {
            method: 'POST',
            body: JSON.stringify({
              currentPassword: password,
            }),
          },
        )

        if (getAccessToken() !== token) return

        const blob = new Blob(
          [JSON.stringify(data, null, 2)],
          { type: 'application/json' },
        )

        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')

        link.href = url
        link.download = 'finwise-account-export.json'

        document.body.appendChild(link)
        link.click()
        link.remove()

        window.setTimeout(() => {
          URL.revokeObjectURL(url)
        }, 1000)

        resetForm()
        notify('Account data export downloaded')
      } else {
        await requestNoContent('auth/delete-account', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: password,
            confirmation,
          }),
        })

        resetForm()

        if (getAccessToken() === token) {
          notify('Your account has been deleted.')
          await signOut()
        }
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Account operation failed.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Account" />

      <CardBody className="flex flex-col pt-0">
        <EmailVerificationSection />
        <ChangePasswordSection />

        <div className="flex items-center gap-4 border-b border-border py-4">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"
            aria-hidden="true"
          >
            <Download className="size-4" />
          </span>

          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Export data</span>
            <span className="text-xs text-muted-foreground">
              Download a copy of your account and financial records.
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={pending || USE_MOCK_API}
            onClick={() => selectAction('export')}
          >
            Export
          </Button>
        </div>

        <div className="flex items-center gap-4 py-4">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive"
            aria-hidden="true"
          >
            <Trash2 className="size-4" />
          </span>

          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Delete account</span>
            <span className="text-xs text-muted-foreground">
              Permanently remove your account and associated records.
            </span>
          </div>

          <Button
            variant="danger"
            size="sm"
            disabled={pending || USE_MOCK_API}
            onClick={() => selectAction('delete')}
          >
            Delete
          </Button>
        </div>

        {mode && (
          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 rounded-xl border border-border p-4"
          >
            <h3 className="font-semibold">
              {mode === 'export'
                ? 'Export account data'
                : 'Permanently delete account'}
            </h3>

            {mode === 'export' ? (
              <p className="text-sm text-muted-foreground">
                Your export contains private financial information.
                Keep the downloaded file somewhere secure.
              </p>
            ) : (
              <p className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive">
                This permanently removes your account, transactions,
                budgets, savings goals, assessments, portfolios and
                learning progress. This action cannot be undone.
                Export your data first if you want to keep a copy.
              </p>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Field label="Current password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={pending}
                required
              />
            </Field>

            {mode === 'delete' && (
              <Field label="Type DELETE to confirm">
                <Input
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  autoComplete="off"
                  disabled={pending}
                  required
                />
              </Field>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={resetForm}
                disabled={pending}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant={mode === 'delete' ? 'danger' : 'primary'}
                loading={pending}
                disabled={mode === 'delete' && confirmation !== 'DELETE'}
              >
                {mode === 'export'
                  ? 'Download export'
                  : 'Permanently delete account'}
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  )
}
function PrivacySection() {
  return (
    <Card>
      <CardHeader title="Privacy & data" icon={<Lock />} />
      <CardBody className="flex flex-col gap-3 pt-0 text-sm leading-relaxed text-muted-foreground">
        <p>In live mode, financial records and profile details are stored in PostgreSQL. Theme and notification preferences are account-synchronized. Learning progress is saved to your account.</p>
        <p>There are no bank connections. Do not enter sensitive financial information in this prototype: use synthetic test data during development. Passwords are stored as hashes by the backend. The Money Mentor uses rule-based educational responses.</p>
        <p>The mentor provides general education only and isn’t a substitute for a qualified financial professional.</p>
      </CardBody>
    </Card>
  )
}

function ChangePasswordSection() {
  const { signOut } = useAuth()
  const { notify } = useToast()

  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function resetForm() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
  }

  function closeForm() {
    resetForm()
    setOpen(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    if (pending || USE_MOCK_API) return

    setError(null)

    if (!currentPassword) {
      setError('Enter your current password.')
      return
    }

    const policyError = newPasswordError(newPassword)

    if (policyError) {
      setError(policyError)
      return
    }

    if (newPassword === currentPassword) {
      setError('Choose a different password.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    const token = getAccessToken()

    if (!token) {
      setError('Please sign in again.')
      return
    }

    setPending(true)

    try {
      await requestNoContent('auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      })

      closeForm()

      if (getAccessToken() === token) {
        notify('Password changed. Please sign in again.')
        await signOut()
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Unable to change password.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="border-b border-border pb-4">
      <div className="flex items-center gap-4">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"
          aria-hidden="true"
        >
          <KeyRound className="size-4" />
        </span>

        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold">
            Change password
          </span>

          <span className="text-xs text-muted-foreground">
            Update your password and sign out existing sessions.
          </span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={pending || USE_MOCK_API}
          aria-expanded={open}
          onClick={() => {
            if (open) closeForm()
            else setOpen(true)
          }}
        >
          {open ? 'Cancel' : 'Change'}
        </Button>
      </div>

      {open && (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-4 rounded-xl border border-border p-4"
        >
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <Field label="Current password">
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              disabled={pending}
              required
            />
          </Field>

          <Field
            label="New password"
            hint="Use 15-128 characters or a memorable passphrase."
          >
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              disabled={pending}
              required
            />
          </Field>

          <Field label="Confirm new password">
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              disabled={pending}
              required
            />
          </Field>

          <p className="text-xs text-muted-foreground">
            Changing your password will require you to sign in again
            on all devices.
          </p>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={closeForm}
              disabled={pending}
            >
              Cancel
            </Button>

            <Button type="submit" loading={pending}>
              Update password
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
