import { Link } from "react-router-dom";
import { ROUTES } from "@constants/routes";
import { LEGAL_INFO } from "../legal.constants";
import LegalDocumentLayout, {
  LegalSection,
} from "../components/LegalDocumentLayout";

export default function AccountDeletionPage() {
  return (
    <LegalDocumentLayout
      title="Account &amp; Data Deletion Request"
      subtitle={`How to request deactivation or deletion of your ${LEGAL_INFO.appName} account and personal data.`}
    >
      <LegalSection title="1. How to Request Account Deletion">
        <p>
          Because {LEGAL_INFO.appName} uses company-managed accounts for
          construction ERP operations, you can request account deactivation or
          data deletion using either of the following methods:
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <strong>Via Your Company HR / Admin:</strong> Ask your company’s HR
            Manager or System Administrator to deactivate or archive your
            employee profile and revoke your login access.
          </li>
          <li>
            <strong>Via Email:</strong> Send an email to{" "}
            <a
              href={`mailto:${LEGAL_INFO.supportEmail}?subject=Account%20Deletion%20Request%20-%20${encodeURIComponent(LEGAL_INFO.appName)}`}
              className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
            >
              {LEGAL_INFO.supportEmail}
            </a>{" "}
            with the subject line{" "}
            <strong>&ldquo;Account Deletion Request&rdquo;</strong> from your
            registered email address, including:
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
              <li>Your full name</li>
              <li>Registered login email address</li>
              <li>Employee code (if known)</li>
              <li>Company / organization name</li>
            </ul>
          </li>
        </ol>
      </LegalSection>

      <LegalSection title="2. What Happens After Your Request">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            We verify your identity and coordinate with your organization’s
            authorized administrator where required.
          </li>
          <li>
            Your login credentials, active sessions, and push notification
            tokens are revoked immediately upon approval so the account can no
            longer be accessed.
          </li>
          <li>
            Requests are processed within{" "}
            <strong>{LEGAL_INFO.retentionResponseDays}</strong>. You will
            receive email confirmation once completed.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Data Deleted vs. Data Retained">
        <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-white">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                  Login credentials, active sessions &amp; claim tokens
                </td>
                <td className="px-4 py-2.5">
                  Revoked and deleted/invalidated immediately
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                  Push notification device tokens (FCM / APNs)
                </td>
                <td className="px-4 py-2.5">Permanently deleted</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                  Personal contact details (email, phone, emergency contact)
                </td>
                <td className="px-4 py-2.5">
                  Deleted or anonymized once no longer required by law
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                  Operational, payroll &amp; statutory audit records (attendance,
                  fuel ledger, expense vouchers, safety incident reports)
                </td>
                <td className="px-4 py-2.5">
                  Retained in archived/restricted form as required for legal,
                  tax, payroll, and safety audit compliance
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title="4. Related Policies &amp; Contact">
        <p>
          For full details on how we handle personal data, see our{" "}
          <Link
            to={ROUTES.LEGAL.PRIVACY_POLICY}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            to={ROUTES.LEGAL.TERMS}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            Terms and Conditions
          </Link>
          . For assistance, email{" "}
          <a
            href={`mailto:${LEGAL_INFO.supportEmail}`}
            className="font-medium text-violet-600 underline underline-offset-2 dark:text-violet-400"
          >
            {LEGAL_INFO.supportEmail}
          </a>
          .
        </p>
      </LegalSection>
    </LegalDocumentLayout>
  );
}
