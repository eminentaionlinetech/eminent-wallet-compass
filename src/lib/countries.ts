export type Country = {
  code: string;
  name: string;
  dialCode: string;
  regionLabel: string;
  postalLabel: string;
  postalRequired: boolean;
};

export const COUNTRIES: Country[] = [
  { code: "NG", name: "Nigeria", dialCode: "+234", regionLabel: "State", postalLabel: "Postal code", postalRequired: false },
  { code: "GH", name: "Ghana", dialCode: "+233", regionLabel: "Region", postalLabel: "Digital address", postalRequired: false },
  { code: "KE", name: "Kenya", dialCode: "+254", regionLabel: "County", postalLabel: "Postal code", postalRequired: false },
  { code: "GB", name: "United Kingdom", dialCode: "+44", regionLabel: "County", postalLabel: "Postcode", postalRequired: true },
  { code: "US", name: "United States", dialCode: "+1", regionLabel: "State", postalLabel: "ZIP code", postalRequired: true },
];

export function getCountry(code: string | null | undefined): Country | undefined {
  return COUNTRIES.find((c) => c.code === code);
}
