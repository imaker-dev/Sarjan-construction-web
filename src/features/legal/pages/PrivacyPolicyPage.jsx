import { Link } from "react-router-dom";
import { ROUTES } from "@constants/routes";
import { LEGAL_INFO } from "../legal.constants";
import LegalDocumentLayout, {
  LegalSection,
} from "../components/LegalDocumentLayout";

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      title="Privacy Policy"
      subtitle={`How ${LEGAL_INFO.companyName} collects, uses, stores, and protects information in ${LEGAL_INFO.appName}.`}
    >
      <LegalSection title="1. Overview">
        <p>
          {LEGAL_INFO.appName} is an enterprise workforce, machinery, fuel,
          safety, and finance operations platform operated by{" "}
          <strong>{LEGAL_INFO.companyName}</strong>. This Privacy Policy explains
          what information we collect through our mobile application (Android and
          iOS) and web portal, how we use it, and how users can request access or
          deletion.
        </p>
      </LegalSection>

      <LegalSection title="2. Information We Collect">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Account &amp; Profile Data:</strong> Full name, employee code,
            email address, phone number, designation, department, assigned
            project/site, and role permissions.
          </li>
          <li>
            <strong>Precise Location Data (GPS):</strong> Collected only while
            using the app for verified operations such as attendance punch-in and
            punch-out, geo-tagged fuel dispensing/receipt logs, daily site
            reports, and safety hazard reporting.
          </li>
          <li>
            <strong>Camera, Photos &amp; Documents:</strong> Images and files you
            explicitly capture or upload, including attendance verification
            photos, machinery meter readings (hour meter / odometer), fuel slips
            and delivery receipts, expense bills/vouchers, inspection checklists,
            Toolbox Talk (TBT) records, and safety hazard evidence.
          </li>
          <li>
            <strong>Device &amp; Notification Identifiers:</strong> Push
            notification tokens (Firebase Cloud Messaging / Apple Push
            Notification service) to deliver real-time alerts for approvals,
            assignments, safety events, and clock-in reminders.
          </li>
          <li>
            <strong>Operational &amp; Security Logs:</strong> Session metadata,
            timestamps, IP address, and immutable audit trail records of actions
            performed within the platform.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. How We Use Information">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Authenticate users and enforce role-based, site-scoped access.</li>
          <li>
            Record and verify employee attendance, breaks, leaves, and monthly
            attendance reports.
          </li>
          <li>
            Manage machinery requests, allocations, inspections, pre-work and
            completion reports, maintenance, and fuel inventory/dispensing.
          </li>
          <li>
            Track safety hazards, TBT sessions, daily site reports, and approved
            site wallet expenses/vouchers.
          </li>
          <li>
            Send operational notifications, maintain security, prevent misuse,
            and fulfill legal, tax, and audit obligations.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Data Sharing &amp; Third Parties">
        <p>
          We do <strong>not</strong> sell, rent, or trade personal information,
          and we do <strong>not</strong> use third-party advertising trackers.
          Data is accessible only to authorized personnel within your employing
          organization based on assigned permissions and site/project scope, and
          to trusted infrastructure providers (cloud hosting, database storage,
          email delivery, and push notification services) strictly to operate
          the service.
        </p>
      </LegalSection>

      <LegalSection title="5. Data Security">
        <p>
          All data transmitted between the app and our servers is encrypted in
          transit using HTTPS/TLS (and secure WebSockets <code>wss://</code>).
          Access to uploaded documents and photos is restricted using
          time-limited signed URLs and tenant/company isolation controls.
          Passwords are stored using strong one-way cryptographic hashing.
        </p>
      </LegalSection>

      <LegalSection title="6. Data Retention &amp; Account Deletion">
        <p>
          We retain operational and personal data only as long as needed for
          active employment, business operations, and statutory/audit compliance.
          To deactivate or delete your account and personal data, please follow
          the instructions on our{" "}
          <Link
            to={ROUTES.LEGAL.ACCOUNT_DELETION}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            Account Deletion page
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="7. Children’s Privacy">
        <p>
          {LEGAL_INFO.appName} is intended solely for authorized adult employees
          and contractors in a workplace context and is not directed at children
          under the age of 18.
        </p>
      </LegalSection>

      <LegalSection title="8. Changes to This Policy">
        <p>
          We may update this Privacy Policy from time to time. Changes will be
          posted on this page with an updated &ldquo;Last updated&rdquo; date.
        </p>
      </LegalSection>

      <LegalSection title="9. Contact Us">
        <p>
          For privacy questions or data requests, contact{" "}
          <a
            href={`mailto:${LEGAL_INFO.privacyEmail}`}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            {LEGAL_INFO.privacyEmail}
          </a>{" "}
          or write to {LEGAL_INFO.companyName}, {LEGAL_INFO.companyAddress}.
        </p>
      </LegalSection>
    </LegalDocumentLayout>
  );
}
