import { Link } from "react-router-dom";
import { ROUTES } from "@constants/routes";
import { LEGAL_INFO } from "../legal.constants";
import LegalDocumentLayout, {
  LegalSection,
} from "../components/LegalDocumentLayout";

export default function TermsAndConditionsPage() {
  return (
    <LegalDocumentLayout
      title="Terms and Conditions"
      subtitle={`Terms governing access to and use of ${LEGAL_INFO.appName}.`}
    >
      <LegalSection title="1. Acceptance of Terms">
        <p>
          By accessing or using <strong>{LEGAL_INFO.appName}</strong> (Android,
          iOS, or Web), you agree to be bound by these Terms and Conditions and
          our{" "}
          <Link
            to={ROUTES.LEGAL.PRIVACY_POLICY}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            Privacy Policy
          </Link>
          . If you do not agree, do not use the application.
        </p>
      </LegalSection>

      <LegalSection title="2. Authorized Enterprise Accounts">
        <p>
          Accounts are provisioned and managed by authorized administrators of
          your employing company. Access to modules such as Attendance, Leave,
          Machinery, Fuel, Safety, Site Reports, and Finance/Site Wallets is
          governed by your organization’s assigned roles, department
          memberships, and project/site scopes.
        </p>
      </LegalSection>

      <LegalSection title="3. Account Security">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Keep your login credentials and onboarding claim/invitation links
            confidential.
          </li>
          <li>
            Do not impersonate another employee or share your account to punch
            attendance, approve requests, dispense fuel, or submit reports.
          </li>
          <li>
            Notify your administrator immediately if you suspect unauthorized
            access to your account.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Acceptable Use &amp; Data Accuracy">
        <p>
          You agree to use {LEGAL_INFO.appName} solely for legitimate business
          operations and to submit accurate, truthful information—including
          attendance logs, GPS check-ins, machinery meter readings, fuel
          receipts, inspection findings, safety hazards, and expense vouchers.
          Falsifying operational or financial records is strictly prohibited and
          may result in immediate account suspension.
        </p>
      </LegalSection>

      <LegalSection title="5. Uploaded Content &amp; Evidence">
        <p>
          Photos, documents, and notes uploaded to {LEGAL_INFO.appName} remain
          the property of your organization and are stored for operational
          verification, safety compliance, and auditability. You must not upload
          unlawful, malicious, or irrelevant content.
        </p>
      </LegalSection>

      <LegalSection title="6. Intellectual Property">
        <p>
          All software, designs, interfaces, logos, and documentation within{" "}
          {LEGAL_INFO.appName} are owned by or licensed to{" "}
          {LEGAL_INFO.companyName} and protected by applicable intellectual
          property laws. You may not copy, reverse engineer, or redistribute any
          part of the platform without written permission.
        </p>
      </LegalSection>

      <LegalSection title="7. Service Availability &amp; Updates">
        <p>
          We strive to keep the service available and reliable, but occasional
          downtime may occur for maintenance, security patches, or upgrades.
          Features and policies may be updated periodically without prior notice.
        </p>
      </LegalSection>

      <LegalSection title="8. Account Suspension &amp; Termination">
        <p>
          Your organization or {LEGAL_INFO.companyName} may suspend or revoke
          access if your employment/engagement ends, permissions change, or
          these Terms are violated. Users may also request account deletion as
          described on our{" "}
          <Link
            to={ROUTES.LEGAL.ACCOUNT_DELETION}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            Account Deletion page
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="9. Limitation of Liability">
        <p>
          To the maximum extent permitted by applicable law,{" "}
          {LEGAL_INFO.companyName} is not liable for indirect, incidental, or
          consequential damages arising from the use of, or inability to use,{" "}
          {LEGAL_INFO.appName}, including disruptions caused by device issues,
          network connectivity, or incorrect data entry.
        </p>
      </LegalSection>

      <LegalSection title="10. Contact Information">
        <p>
          For questions regarding these Terms, contact{" "}
          <a
            href={`mailto:${LEGAL_INFO.supportEmail}`}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            {LEGAL_INFO.supportEmail}
          </a>{" "}
          or write to {LEGAL_INFO.companyName}, {LEGAL_INFO.companyAddress}.
        </p>
      </LegalSection>
    </LegalDocumentLayout>
  );
}
