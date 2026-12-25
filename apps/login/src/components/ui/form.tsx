'use client'

// Cut down from Coreloom UI to the fields this app uses: upstream registers every field in one
// object, so they would all end up in the bundle. Same code and API otherwise.
// Coreloom UI — Form: TanStack Form wired to Coreloom's Field and controls.
// `useAppForm` is TanStack's useForm with the field components below attached:
//
//   const form = useAppForm({ defaultValues, validators: { onSubmit: schema }, onSubmit })
//   <form.AppField name="email">{(field) => <field.TextField label="Email" type="email" />}</form.AppField>
//   <form.AppForm><form.FormErrors /><form.SubmitButton>Save</form.SubmitButton></form.AppForm>
//
// Validators accept any Standard Schema (zod, valibot, arktype) or plain functions returning a message.
// Validate on change (`validators: { onChange: schema }`): errors show once a field has been left or the
// form submitted, then update as the user types — with aria-invalid on the control, which is described
// by its error. With `SubmitButton` in a <form>, a submit that fails moves focus to the first invalid field
// and says how many fields need attention in one polite status.
import { createFormHook, createFormHookContexts, useSelector } from '@tanstack/react-form'
import * as React from 'react'

import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/input-group'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import { Spinner } from '@/components/ui/spinner'
import { useCoreloomI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts()

interface FieldIssue {
  message?: string
}

/** Turns TanStack's mixed error values (strings, Standard Schema issues) into `{ message }`. */
function toIssues(errors: unknown[]): FieldIssue[] {
  return errors
    .flatMap((e): unknown[] => (Array.isArray(e) ? e : [e]))
    .map((e) => (typeof e === 'string' ? { message: e } : (e as FieldIssue | null)))
    .filter((e): e is FieldIssue => typeof e?.message === 'string' && e.message !== '')
}

/** State shared by every field component: ids, the invalid flag and the errors to show. */
function useFieldMeta() {
  const field = useFieldContext<unknown>()
  const errors = useSelector(field.store, (s): unknown[] => s.meta.errors)
  const isBlurred = useSelector(field.store, (s) => s.meta.isBlurred)
  const submitted = useSelector(field.form.store, (s) => s.submissionAttempts > 0)
  const baseId = React.useId()
  const id = `${field.name}-${baseId}`
  const issues = toIssues(errors)
  const invalid = (isBlurred || submitted) && issues.length > 0
  return {
    field,
    id,
    labelId: `${id}-label`,
    descriptionId: `${id}-description`,
    errorId: `${id}-error`,
    invalid,
    issues,
  }
}

interface FieldShellProps {
  label: React.ReactNode
  description?: React.ReactNode
  className?: string
}

type VerticalShellProps = FieldShellProps & {
  /** Shown at the right of the label, e.g. a "Forgot password?" link. */
  labelAction?: React.ReactNode
  /** Keeps the label for assistive tech only. */
  hideLabel?: boolean
}

type Meta = ReturnType<typeof useFieldMeta>

function describedBy(meta: Meta, description?: React.ReactNode) {
  return (
    [description ? meta.descriptionId : null, meta.invalid ? meta.errorId : null]
      .filter(Boolean)
      .join(' ') || undefined
  )
}

/** What every labelled field wires the same way: the shell's props, and the control's id and ARIA
 *  plus the props the caller passed through. The field adds its own value and change handler. */
function useVerticalField<P extends VerticalShellProps>({
  label,
  description,
  className,
  labelAction,
  hideLabel,
  ...rest
}: P) {
  const meta = useFieldMeta()
  return {
    meta,
    field: meta.field,
    shell: { meta, label, description, className, labelAction, hideLabel },
    control: {
      ...rest,
      id: meta.id,
      'aria-invalid': meta.invalid || undefined,
      'aria-describedby': describedBy(meta, description),
    },
  }
}

/** Label on top, control, then the description and the error. */
function VerticalShell({
  meta,
  label,
  description,
  className,
  labelAction,
  hideLabel,
  group = false,
  children,
}: VerticalShellProps & {
  meta: Meta
  /** The control is a group (radios, stars, rows) named by the label's id, not a single input. */
  group?: boolean
  children: React.ReactNode
}) {
  const labelEl = (
    <FieldLabel
      id={meta.labelId}
      htmlFor={group ? undefined : meta.id}
      className={cn(hideLabel && 'sr-only')}
    >
      {label}
    </FieldLabel>
  )
  return (
    <Field data-invalid={meta.invalid || undefined} className={className}>
      {labelAction && !hideLabel ? (
        <div className="flex items-center justify-between gap-3">
          {labelEl}
          {labelAction}
        </div>
      ) : (
        labelEl
      )}
      {children}
      {description ? (
        <FieldDescription id={meta.descriptionId}>{description}</FieldDescription>
      ) : null}
      {meta.invalid && <FieldError id={meta.errorId} errors={meta.issues} />}
    </Field>
  )
}

function TextField({
  label,
  description,
  className,
  labelAction,
  hideLabel,
  ...props
}: VerticalShellProps & Omit<
    React.ComponentProps<typeof Input>,
    'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'id' | 'name' | 'className'
  >) {
  const meta = useFieldMeta()
  const field = meta.field
  const value = useSelector(field.store, (s) => s.value)
  return (
    <VerticalShell
      meta={meta}
      label={label}
      description={description}
      className={className}
      labelAction={labelAction}
      hideLabel={hideLabel}
    >
      <Input
        id={meta.id}
        name={field.name}
        // eslint-disable-next-line @typescript-eslint/no-base-to-string -- the field holds a string or a number; String() is what the input shows.
        value={value == null ? '' : String(value)}
        onChange={(e) => {
          field.handleChange(
            props.type === 'number'
              ? e.target.value === ''
                ? undefined
                : e.target.valueAsNumber
              : e.target.value,
          )
        }}
        onBlur={field.handleBlur}
        aria-invalid={meta.invalid || undefined}
        aria-describedby={describedBy(meta, description)}
        {...props}
      />
    </VerticalShell>
  )
}

/** A one-time code in slots (InputOTP). `submitOnComplete` submits the form when the last slot is filled. */
function OTPField({
  label,
  description,
  className,
  labelAction,
  hideLabel,
  length = 6,
  groupSize = 3,
  pattern,
  submitOnComplete = false,
  autoFocus,
  disabled,
}: VerticalShellProps & {
  length?: number
  /** Slots per group; groups are split by a separator. */
  groupSize?: number
  /** A RegExp source the characters must match, e.g. REGEXP_ONLY_DIGITS from "input-otp". */
  pattern?: string
  submitOnComplete?: boolean
  autoFocus?: boolean
  disabled?: boolean
}) {
  const meta = useFieldMeta()
  const field = meta.field
  const value = useSelector(field.store, (s) => s.value) as string | undefined
  const groups = Array.from({ length: Math.ceil(length / groupSize) }, (_, g) =>
    Array.from(
      { length: Math.min(groupSize, length - g * groupSize) },
      (_, i) => g * groupSize + i,
    ),
  )
  return (
    <VerticalShell
      meta={meta}
      label={label}
      description={description}
      className={className}
      labelAction={labelAction}
      hideLabel={hideLabel}
    >
      <InputOTP
        id={meta.id}
        name={field.name}
        maxLength={length}
        pattern={pattern}
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        disabled={disabled}
        value={value ?? ''}
        onChange={(v: string) => {
          field.handleChange(v)
        }}
        onBlur={field.handleBlur}
        onComplete={() => {
          if (submitOnComplete) void field.form.handleSubmit()
        }}
        aria-invalid={meta.invalid || undefined}
        aria-describedby={describedBy(meta, description)}
        containerClassName="w-auto"
      >
        {groups.map((slots, g) => (
          // eslint-disable-next-line @eslint-react/no-array-index-key -- fixed slot groups computed from the length; they never reorder.
          <React.Fragment key={g}>
            {g > 0 && <InputOTPSeparator />}
            <InputOTPGroup>
              {slots.map((i) => (
                <InputOTPSlot key={i} index={i} aria-invalid={meta.invalid || undefined} />
              ))}
            </InputOTPGroup>
          </React.Fragment>
        ))}
      </InputOTP>
    </VerticalShell>
  )
}

/** A password with a show/hide toggle. Put a "Forgot password?" link in `labelAction`. */
function PasswordField(
  props: VerticalShellProps &
    Omit<
      React.ComponentProps<typeof PasswordInput>,
      'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'id' | 'name' | 'className'
    >,
) {
  const { shell, control, field } = useVerticalField(props)
  const value = useSelector(field.store, (s) => s.value) as string | undefined
  return (
    <VerticalShell {...shell}>
      <PasswordInput
        {...control}
        name={field.name}
        value={value ?? ''}
        onChange={(e) => {
          field.handleChange(e.target.value)
        }}
        onBlur={field.handleBlur}
      />
    </VerticalShell>
  )
}

const FOCUSABLE =
  'input:not([type="hidden"]), select, textarea, button, [contenteditable="true"], [tabindex]:not([tabindex="-1"])'

/** The control to focus in the first invalid field (in DOM order): the one marked invalid, else the
 *  one its label names, else the first one. */
function firstInvalidControl(form: HTMLFormElement | null | undefined) {
  const field = form?.querySelector('[data-slot="field"][data-invalid="true"]')
  if (!field) return null
  const controls = [...field.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.matches(':disabled, [aria-hidden="true"]'),
  )
  return (
    controls.find((el) => el.getAttribute('aria-invalid') === 'true') ??
    field.querySelector('label')?.control ??
    controls[0]
  )
}

/** After a submit that left the form invalid: focus on the first invalid field, and how many fields
 *  need attention in one polite status. The count follows the fields as they are corrected. */
function SubmitStatus() {
  const t = useCoreloomI18n().messages.form
  const form = useFormContext()
  const ref = React.useRef<HTMLSpanElement>(null)
  // Focus only moves after the person submitted the <form>: a `handleSubmit()` called from code
  // (on mount, from another control) must not take focus away from where they are.
  const userSubmitted = React.useRef(false)
  React.useEffect(() => {
    const el = ref.current?.closest('form')
    if (!el) return
    const mark = () => {
      userSubmitted.current = true
    }
    el.addEventListener('submit', mark)
    return () => {
      el.removeEventListener('submit', mark)
    }
  }, [])
  const attempts = useSelector(form.store, (s) => s.submissionAttempts)
  const isSubmitting = useSelector(form.store, (s) => s.isSubmitting)
  const invalidCount = useSelector(form.store, (s) =>
    s.submissionAttempts > 0 && !s.isSubmitting
      ? Object.values(s.fieldMeta as Record<string, { errors?: unknown[] } | undefined>).filter(
          (m) => toIssues(m?.errors ?? []).length > 0,
        ).length
      : 0,
  )
  React.useEffect(() => {
    if (isSubmitting || !userSubmitted.current) return
    userSubmitted.current = false
    if (!form.state.isValid) firstInvalidControl(ref.current?.closest('form'))?.focus()
  }, [attempts, isSubmitting, form])
  return (
    <span ref={ref} role="status" className="sr-only">
      {invalidCount > 0 ? t.invalidFields(invalidCount) : null}
    </span>
  )
}

/** Submit button: stays enabled so a click reveals every error; disabled with a spinner while submitting or `pending`.
 *  A submit that fails moves focus to the first invalid field and announces how many need attention. */
function SubmitButton({
  children,
  pendingLabel,
  pending = false,
  disabled,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'type'> & {
  pendingLabel?: React.ReactNode
  /** Busy state you control (an OAuth redirect, a parent's request), on top of the form's own submission. */
  pending?: boolean
}) {
  const form = useFormContext()
  const isSubmitting = useSelector(form.store, (s) => s.isSubmitting)
  const busy = isSubmitting || pending
  return (
    <>
      <SubmitStatus />
      <Button
        {...props}
        type="submit"
        data-submitting={isSubmitting || undefined}
        aria-busy={busy || undefined}
        disabled={busy || disabled}
      >
        {busy && <Spinner className="text-current" />}
        {busy && pendingLabel ? pendingLabel : children}
      </Button>
    </>
  )
}

const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, PasswordField, OTPField },
  formComponents: { SubmitButton },
})

export { useAppForm }
