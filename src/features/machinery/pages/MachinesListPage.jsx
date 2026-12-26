import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SiteMachinesPanel from "../components/SiteMachinesPanel";

export default function MachinesListPage() {
  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Register"
        breadcrumbs={[{ label: "Machinery" }]}
      />
      <SiteMachinesPanel />
    </div>
  );
}
