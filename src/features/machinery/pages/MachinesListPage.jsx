import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SiteMachinesPanel from "../components/SiteMachinesPanel";

export default function MachinesListPage() {
  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Register"
        description="Browse, register, review, and manage site machinery and equipment."
      />
      <SiteMachinesPanel />
    </div>
  );
}
