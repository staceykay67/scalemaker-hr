import {
  COMPANY_LOCATION,
  COMPANY_NAME,
  CONTACT_EMAIL,
  CONTACT_PHONE_TEL,
} from "@/lib/site-contact";
import { SITE_ORIGIN } from "@/lib/site-sitemap";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "ProfessionalService"],
  name: COMPANY_NAME,
  url: SITE_ORIGIN,
  telephone: CONTACT_PHONE_TEL,
  email: CONTACT_EMAIL,
  description:
    "HR consulting and Scalemaker HRis technology for growing businesses. Strategic HR leadership, practical implementation, and workforce systems.",
  areaServed: "United States",
  address: {
    "@type": "PostalAddress",
    addressRegion: COMPANY_LOCATION,
    addressCountry: "US",
  },
};

export function OrganizationJsonLd() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(organizationJsonLd),
      }}
    />
  );
}