import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';

const SecurityPinField = ({ id, label, value, onChange, description, length = 6 }) => (
  <div className="security-pin-field">
    <label htmlFor={id}>{label}</label>
    {description && <p>{description}</p>}
    <InputOTP
      id={id}
      aria-label={label}
      maxLength={length}
      inputMode="numeric"
      pattern="[0-9]*"
      containerClassName="security-pin-input"
      value={value}
      onChange={(nextValue) => onChange(nextValue.replace(/\D/g, ''))}
    >
      <InputOTPGroup>
        {Array.from({ length }, (_, index) => <InputOTPSlot className="security-pin-slot" key={index} index={index} masked />)}
      </InputOTPGroup>
    </InputOTP>
  </div>
);

export default SecurityPinField;
