import packageJson from "../../package.json";

export const systemBrand = {
  name: "ASCIT",
  version: packageJson.version,
  subtitle: "Asset Care Information Technology System"
} as const;

export const hospitalBrand = {
  name: "RS Awal Bros",
  site: "RS Awal Bros Panam",
  division: "IT"
} as const;
