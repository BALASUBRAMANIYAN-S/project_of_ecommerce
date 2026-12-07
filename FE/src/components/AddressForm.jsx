/* eslint-disable react-refresh/only-export-components */
const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const EMPTY_ADDRESS = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

// same rules as the API, so most mistakes are shown before sending
export const checkAddress = (a) => {
  const e = {};
  if (a.fullName.trim().length < 2) e.fullName = 'Enter the full name';
  if (!/^[6-9]\d{9}$/.test(a.phone.trim())) e.phone = 'Enter a valid 10-digit mobile number';
  if (a.line1.trim().length < 3) e.line1 = 'Enter the address';
  if (a.city.trim().length < 2) e.city = 'Enter the city';
  if (!a.state) e.state = 'Choose the state';
  if (!/^[1-9]\d{5}$/.test(a.pincode.trim())) e.pincode = 'Enter a valid 6-digit PIN code';
  return e;
};

const Field = ({ label, name, value, error, onChange, className = '', ...rest }) => (
  <div className={className}>
    <label htmlFor={`addr-${name}`} className="label">{label}</label>
    <input
      id={`addr-${name}`}
      name={name}
      value={value}
      onChange={onChange}
      className={`input ${error ? 'border-red-400' : ''}`}
      aria-invalid={Boolean(error)}
      {...rest}
    />
    {error && <p className="field-error">{error}</p>}
  </div>
);

const AddressForm = ({ value, onChange, errors = {} }) => {
  const set = (e) => onChange({ ...value, [e.target.name]: e.target.value });
  const err = (k) => errors[k];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" name="fullName" value={value.fullName} onChange={set} error={err('fullName')} autoComplete="name" />
      <Field label="Mobile number" name="phone" value={value.phone} onChange={set} error={err('phone')} autoComplete="tel-national" inputMode="numeric" maxLength={10} />
      <Field label="House no., building, street" name="line1" value={value.line1} onChange={set} error={err('line1')} autoComplete="address-line1" className="sm:col-span-2" />
      <Field label="Area, landmark (optional)" name="line2" value={value.line2} onChange={set} autoComplete="address-line2" className="sm:col-span-2" />
      <Field label="City / Town" name="city" value={value.city} onChange={set} error={err('city')} autoComplete="address-level2" />
      <Field label="PIN code" name="pincode" value={value.pincode} onChange={set} error={err('pincode')} autoComplete="postal-code" inputMode="numeric" maxLength={6} />
      <div className="sm:col-span-2">
        <label htmlFor="addr-state" className="label">State</label>
        <select id="addr-state" name="state" value={value.state} onChange={set} className={`input ${err('state') ? 'border-red-400' : ''}`} autoComplete="address-level1">
          <option value="">Choose state</option>
          {STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {err('state') && <p className="field-error">{err('state')}</p>}
      </div>
    </div>
  );
};

export const AddressText = ({ address }) => (
  <div className="text-sm leading-relaxed">
    <p className="font-semibold">{address.fullName}</p>
    <p className="text-gray-600">
      {address.line1}
      {address.line2 ? `, ${address.line2}` : ''}
    </p>
    <p className="text-gray-600">
      {address.city}, {address.state} – {address.pincode}
    </p>
    <p className="text-gray-600">Mobile: {address.phone}</p>
  </div>
);

export default AddressForm;
