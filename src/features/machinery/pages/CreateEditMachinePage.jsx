import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  IconCurrencyRupee,
  IconGauge,
  IconTractor,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import FormSection from "@components/ui/FormSection";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import {
  createMachine,
  getMachineDetails,
  listMachineryCategories,
  listMachineryProviders,
  updateMachine,
} from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import {
  BILLING_BASIS_OPTIONS,
  CONDITION_OPTIONS,
  ENERGY_TYPE_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  RECEIPT_SOURCE_OPTIONS,
  RESPONSIBILITY_OPTIONS,
} from "../machinery.constants";

export default function CreateEditMachinePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const machineId = searchParams.get("machineId");
  const initialSiteId = searchParams.get("siteId") || "";
  const initialCategoryId = searchParams.get("categoryId") || "";
  const isEdit = Boolean(machineId);

  const { categories, providers, machineDetails, isLoadingDetails, isMutating } = useSelector(
    (state) => state.machinery
  );
  const { sitesData } = useSelector((state) => state.site);
  const { departmentsData } = useSelector((state) => state.department);

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);

  useEffect(() => {
    dispatch(listMachineryCategories());
    dispatch(listMachineryProviders({ status: "ACTIVE", limit: 100 }));
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments());
    if (machineId) dispatch(getMachineDetails(machineId));
  }, [dispatch, machineId, sites.length, departments.length]);

  const m = isEdit ? machineDetails : null;

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      siteId: m?.siteId || initialSiteId || "",
      departmentId: m?.departmentId || "",
      categoryId: m?.categoryId || initialCategoryId || "",
      ownershipType: m?.ownershipType || "COMPANY_OWNED",
      name: m?.name || "",
      manufacturer: m?.manufacturer || "",
      model: m?.model || "",
      manufacturingYear: m?.manufacturingYear || "",
      serialNumber: m?.serialNumber || "",
      engineNumber: m?.engineNumber || "",
      energyType: m?.energyType || "DIESEL",
      hasHourMeter: m?.hasHourMeter ?? true,
      initialHourMeterReading: m?.initialHourMeterReading || "",
      initialOdometerReading: m?.initialOdometerReading || "",
      readingAt: m?.readingAt ? String(m.readingAt).slice(0, 10) : "",
      tankCapacityLitres: m?.tankCapacityLitres || "",
      receivedAt: m?.receivedAt ? String(m.receivedAt).slice(0, 10) : "",
      receiptSource: m?.receiptSource || "PURCHASE",
      initialCondition: m?.initialCondition || "GOOD",
      observedDamage: m?.observedDamage || "",
      provenanceExplanation: m?.provenanceExplanation || "",
      // Owned (backend returns flat fields)
      purchaseDate: (m?.purchaseDate ?? m?.owned?.purchaseDate)
        ? String(m?.purchaseDate ?? m?.owned?.purchaseDate).slice(0, 10)
        : "",
      supplierId: m?.supplierId ?? m?.owned?.supplierId ?? "",
      invoiceNumber: m?.invoiceNumber ?? m?.owned?.invoiceNumber ?? "",
      purchaseAmount: m?.purchaseAmount ?? m?.owned?.purchaseAmount ?? "",
      // Rented
      rentalVendorId: m?.rentalVendorId ?? m?.rented?.rentalVendorId ?? "",
      agreementReference: m?.agreementReference ?? m?.rented?.agreementReference ?? "",
      agreementStart: (m?.agreementStart ?? m?.rented?.agreementStart)
        ? String(m?.agreementStart ?? m?.rented?.agreementStart).slice(0, 10)
        : "",
      agreementEnd: (m?.agreementEnd ?? m?.rented?.agreementEnd)
        ? String(m?.agreementEnd ?? m?.rented?.agreementEnd).slice(0, 10)
        : "",
      rateAmount: m?.rateAmount ?? m?.rented?.rateAmount ?? "",
      billingBasis: m?.billingBasis ?? m?.rented?.billingBasis ?? "MONTHLY",
      mobilizationCharge: m?.mobilizationCharge ?? m?.rented?.mobilizationCharge ?? "",
      depositAmount: m?.depositAmount ?? m?.rented?.depositAmount ?? "",
      fuelResponsibility:
        m?.fuelResponsibility ?? m?.rented?.fuelResponsibility ?? m?.provided?.fuelResponsibility ?? "OWNER",
      operatorResponsibility:
        m?.operatorResponsibility ?? m?.rented?.operatorResponsibility ?? m?.provided?.operatorResponsibility ?? "VENDOR",
      maintenanceResponsibility:
        m?.maintenanceResponsibility ?? m?.rented?.maintenanceResponsibility ?? "VENDOR",
      transportResponsibility:
        m?.transportResponsibility ?? m?.rented?.transportResponsibility ?? "VENDOR",
      // Provided
      providingVendorId: m?.providingVendorId ?? m?.provided?.providingVendorId ?? "",
      authorizationReference: m?.authorizationReference ?? m?.provided?.authorizationReference ?? "",
      availabilityStart: (m?.availabilityStart ?? m?.provided?.availabilityStart)
        ? String(m?.availabilityStart ?? m?.provided?.availabilityStart).slice(0, 10)
        : "",
    },
    validationSchema: Yup.object({
      siteId: Yup.string().required("Site is required"),
      departmentId: Yup.string().required("Backing Machinery Department is required"),
      categoryId: Yup.string().required("Category is required"),
      ownershipType: Yup.string().required("Ownership type is required"),
      name: Yup.string().trim().required("Machine name is required"),
      manufacturingYear: Yup.number()
        .transform((v, orig) => (orig === "" || orig === null ? undefined : v))
        .integer("Enter a valid year")
        .min(1950, "Year must be 1950 or later")
        .max(new Date().getFullYear() + 1, "Year cannot be in the far future")
        .nullable(),
      initialHourMeterReading: Yup.number()
        .transform((v, orig) => (orig === "" || orig === null ? undefined : v))
        .min(0, "Reading cannot be negative")
        .nullable(),
      initialOdometerReading: Yup.number()
        .transform((v, orig) => (orig === "" || orig === null ? undefined : v))
        .min(0, "Reading cannot be negative")
        .nullable(),
      tankCapacityLitres: Yup.number()
        .transform((v, orig) => (orig === "" || orig === null ? undefined : v))
        .min(0, "Capacity cannot be negative")
        .nullable(),
      readingAt: Yup.string().when(
        ["initialHourMeterReading", "initialOdometerReading"],
        {
          is: (hm, odo) =>
            Boolean(String(hm ?? "").trim() || String(odo ?? "").trim()),
          then: (s) => s.required("Reading date is required when an initial reading is entered"),
          otherwise: (s) => s.notRequired(),
        }
      ),
    }),
    onSubmit: async (values) => {
      const selectedCat = categories.find((c) => c.id === values.categoryId);
      const app = selectedCat?.descriptor?.applicability || {
        hasHourMeter: true,
        hasOdometer: false,
        hasFuelTank: true,
      };

      const payload = {
        ...(isEdit
          ? { expectedVersion: m?.version ?? 0 }
          : {
              idempotencyKey: `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              siteId: values.siteId,
              departmentId: values.departmentId,
              categoryId: values.categoryId,
              ownershipType: values.ownershipType,
            }),
        name: values.name.trim(),
        ...(values.manufacturer.trim() ? { manufacturer: values.manufacturer.trim() } : {}),
        ...(values.model.trim() ? { model: values.model.trim() } : {}),
        ...(values.manufacturingYear ? { manufacturingYear: Number(values.manufacturingYear) } : {}),
        ...(values.serialNumber.trim() ? { serialNumber: values.serialNumber.trim() } : {}),
        ...(values.engineNumber.trim() ? { engineNumber: values.engineNumber.trim() } : {}),
        ...(values.energyType ? { energyType: values.energyType } : {}),
        ...((app.hasHourMeter ?? app.hourMeter)
          ? {
              hasHourMeter: Boolean(values.hasHourMeter),
              ...(values.initialHourMeterReading
                ? { initialHourMeterReading: String(values.initialHourMeterReading).trim() }
                : {}),
            }
          : {}),
        ...((app.hasOdometer ?? app.odometer) && values.initialOdometerReading
          ? { initialOdometerReading: String(values.initialOdometerReading).trim() }
          : {}),
        ...((values.initialHourMeterReading || values.initialOdometerReading) && values.readingAt
          ? { readingAt: new Date(values.readingAt).toISOString() }
          : {}),
        ...((app.hasFuelTank ?? app.tank) && values.tankCapacityLitres
          ? { tankCapacityLitres: String(values.tankCapacityLitres).trim() }
          : {}),
        ...(values.receivedAt ? { receivedAt: values.receivedAt } : {}),
        ...(values.receiptSource ? { receiptSource: values.receiptSource } : {}),
        ...(values.initialCondition ? { initialCondition: values.initialCondition } : {}),
        ...(values.observedDamage.trim() ? { observedDamage: values.observedDamage.trim() } : {}),
        ...(values.provenanceExplanation.trim()
          ? { provenanceExplanation: values.provenanceExplanation.trim() }
          : {}),
      };

      if (values.ownershipType === "COMPANY_OWNED") {
        const owned = {};
        if (values.purchaseDate) owned.purchaseDate = values.purchaseDate;
        if (values.supplierId) owned.supplierId = values.supplierId;
        if (values.invoiceNumber.trim()) owned.invoiceNumber = values.invoiceNumber.trim();
        if (values.purchaseAmount) {
          owned.purchaseAmount = String(values.purchaseAmount).trim();
          owned.purchaseCurrency = "INR";
        }
        payload.owned = owned;
      } else if (values.ownershipType === "RENTED") {
        const rented = {
          ...(values.rentalVendorId ? { rentalVendorId: values.rentalVendorId } : {}),
          ...(values.agreementReference.trim()
            ? { agreementReference: values.agreementReference.trim() }
            : {}),
          ...(values.agreementStart ? { agreementStart: values.agreementStart } : {}),
          ...(values.agreementEnd ? { agreementEnd: values.agreementEnd } : {}),
          ...(values.rateAmount
            ? {
                rateAmount: String(values.rateAmount).trim(),
                rateCurrency: "INR",
              }
            : {}),
          ...(values.billingBasis ? { billingBasis: values.billingBasis } : {}),
          ...(values.mobilizationCharge
            ? { mobilizationCharge: String(values.mobilizationCharge).trim() }
            : {}),
          ...(values.depositAmount ? { depositAmount: String(values.depositAmount).trim() } : {}),
          fuelResponsibility: values.fuelResponsibility,
          operatorResponsibility: values.operatorResponsibility,
          maintenanceResponsibility: values.maintenanceResponsibility,
          transportResponsibility: values.transportResponsibility,
        };
        payload.rented = rented;
      } else {
        payload.provided = {
          ...(values.providingVendorId ? { providingVendorId: values.providingVendorId } : {}),
          ...(values.authorizationReference.trim()
            ? { authorizationReference: values.authorizationReference.trim() }
            : {}),
          ...(values.availabilityStart ? { availabilityStart: values.availabilityStart } : {}),
          fuelResponsibility: values.fuelResponsibility,
          operatorResponsibility: values.operatorResponsibility,
          maintenanceResponsibility: values.maintenanceResponsibility,
        };
      }

      try {
        if (isEdit) {
          await dispatch(updateMachine({ id: machineId, values: payload })).unwrap();
          toast.success("Machine draft updated");
          navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${machineId}`);
        } else {
          const res = await dispatch(createMachine(payload)).unwrap();
          const created = res?.machine || res;
          toast.success(`Machine draft ${created?.code || ""} created`);
          navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${created.id}`);
        }
      } catch {
        // handled in slice
      }
    },
  });

  const machineryDepartments = useMemo(() => {
    const selectedSite = sites.find((s) => s.id === formik.values.siteId);
    return departments.filter((d) => {
      if (d.category !== "MACHINERY" || d.status !== "ACTIVE") return false;
      if (!formik.values.siteId) return true;
      return (
        d.siteId === formik.values.siteId ||
        d.scopeId === formik.values.siteId ||
        (selectedSite?.projectId && d.projectId === selectedSite.projectId) ||
        d.scopeType === "COMPANY"
      );
    });
  }, [departments, formik.values.siteId, sites]);

  const publishedCategories = useMemo(
    () => categories.filter((c) => c.status === "PUBLISHED" || c.id === formik.values.categoryId),
    [categories, formik.values.categoryId]
  );

  const selectedCategory = categories.find((c) => c.id === formik.values.categoryId);
  const applicability = selectedCategory?.descriptor?.applicability || {
    hourMeter: true,
    odometer: false,
    tank: true,
  };

  if (isEdit && (isLoadingDetails || !m || m.id !== machineId)) {
    return (
      <div className="space-y-6 pb-12">
        <PageHeaderBanner
          title="Edit Machine Draft"
          breadcrumbs={[
            { label: "Machinery", to: "/machinery" },
            { label: "Edit Draft" },
          ]}
        />
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-700/60 dark:bg-[#1C2536]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isLoadingDetails ? "Loading machine draft..." : "Machine draft not found."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title={isEdit ? `Edit Machine Draft (${m?.code || ""})` : "Register New Machine"}
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          ...(isEdit && m?.id
            ? [{ label: m.name || m.code || "Details", to: `/machinery/details?machineId=${m.id}` }]
            : []),
          { label: isEdit ? "Edit Draft" : "Register Machine" },
        ]}
      />

      <form onSubmit={formik.handleSubmit} className="space-y-6">
        <FormSection
          title="Basic Details & Location"
          description="Select the site, backing Machinery department, and equipment category."
          icon={IconTractor}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              id="siteId"
              name="siteId"
              label="Site"
              required
              disabled={isEdit}
              options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
              value={formik.values.siteId}
              onChange={formik.handleChange}
              error={formik.touched.siteId && formik.errors.siteId}
            />
            <SelectField
              id="departmentId"
              name="departmentId"
              label="Machinery Department"
              required
              disabled={isEdit}
              options={machineryDepartments.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.code})`,
              }))}
              value={formik.values.departmentId}
              onChange={formik.handleChange}
              error={formik.touched.departmentId && formik.errors.departmentId}
            />
            <SelectField
              id="categoryId"
              name="categoryId"
              label="Equipment Category"
              required
              disabled={isEdit}
              options={publishedCategories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              value={formik.values.categoryId}
              onChange={formik.handleChange}
              error={formik.touched.categoryId && formik.errors.categoryId}
            />
            <InputField
              id="name"
              name="name"
              label="Machine Name"
              placeholder="e.g. CAT 320 Excavator"
              required
              value={formik.values.name}
              onChange={formik.handleChange}
              error={formik.touched.name && formik.errors.name}
            />
            <InputField
              id="manufacturer"
              name="manufacturer"
              label="Manufacturer"
              placeholder="e.g. Caterpillar"
              value={formik.values.manufacturer}
              onChange={formik.handleChange}
            />
            <InputField
              id="model"
              name="model"
              label="Model"
              placeholder="e.g. 320D"
              value={formik.values.model}
              onChange={formik.handleChange}
            />
            <InputField
              id="manufacturingYear"
              name="manufacturingYear"
              type="number"
              label="Manufacturing Year"
              placeholder="2019"
              value={formik.values.manufacturingYear}
              onChange={formik.handleChange}
            />
            <InputField
              id="serialNumber"
              name="serialNumber"
              label="Serial Number"
              value={formik.values.serialNumber}
              onChange={formik.handleChange}
            />
            <InputField
              id="engineNumber"
              name="engineNumber"
              label="Engine Number"
              value={formik.values.engineNumber}
              onChange={formik.handleChange}
            />
          </div>
        </FormSection>

        <FormSection
          title="Meters, Fuel & Receipt"
          description="Only fields applicable to the selected category are active."
          icon={IconGauge}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              id="energyType"
              name="energyType"
              label="Energy / Fuel Type"
              options={ENERGY_TYPE_OPTIONS}
              value={formik.values.energyType}
              onChange={formik.handleChange}
            />
            {(applicability.hasHourMeter ?? applicability.hourMeter) && (
              <InputField
                id="initialHourMeterReading"
                name="initialHourMeterReading"
                label="Initial Hour Meter Reading"
                placeholder="1250.5"
                value={formik.values.initialHourMeterReading}
                onChange={formik.handleChange}
              />
            )}
            {(applicability.hasOdometer ?? applicability.odometer) && (
              <InputField
                id="initialOdometerReading"
                name="initialOdometerReading"
                label="Initial Odometer Reading (km)"
                placeholder="15000"
                value={formik.values.initialOdometerReading}
                onChange={formik.handleChange}
              />
            )}
            {(formik.values.initialHourMeterReading || formik.values.initialOdometerReading) && (
              <InputField
                id="readingAt"
                name="readingAt"
                type="date"
                required
                label="Meter Reading Date"
                value={formik.values.readingAt}
                onChange={formik.handleChange}
              />
            )}
            {(applicability.hasFuelTank ?? applicability.tank) && (
              <InputField
                id="tankCapacityLitres"
                name="tankCapacityLitres"
                label="Tank Capacity (Litres)"
                placeholder="410"
                value={formik.values.tankCapacityLitres}
                onChange={formik.handleChange}
              />
            )}
            <InputField
              id="receivedAt"
              name="receivedAt"
              type="date"
              label="Actual Receipt Date"
              value={formik.values.receivedAt}
              onChange={formik.handleChange}
            />
            <SelectField
              id="receiptSource"
              name="receiptSource"
              label="Receipt Source"
              options={RECEIPT_SOURCE_OPTIONS}
              value={formik.values.receiptSource}
              onChange={formik.handleChange}
            />
            <SelectField
              id="initialCondition"
              name="initialCondition"
              label="Initial Condition"
              options={CONDITION_OPTIONS}
              value={formik.values.initialCondition}
              onChange={formik.handleChange}
            />
          </div>

          {(formik.values.initialCondition === "POOR" ||
            formik.values.initialCondition === "DAMAGED") && (
            <div className="mt-4">
              <TextareaField
                id="observedDamage"
                name="observedDamage"
                required
                label="Observed Damage"
                placeholder="Describe visible damage observed at receipt..."
                rows={2}
                value={formik.values.observedDamage}
                onChange={formik.handleChange}
              />
            </div>
          )}

          {formik.values.receiptSource === "EXISTING_ASSET" && (
            <div className="mt-4">
              <TextareaField
                id="provenanceExplanation"
                name="provenanceExplanation"
                label="Legacy Asset Provenance Explanation"
                placeholder="Explain acquisition history when original purchase invoice/supplier is unavailable..."
                rows={2}
                value={formik.values.provenanceExplanation}
                onChange={formik.handleChange}
              />
            </div>
          )}
        </FormSection>

        <FormSection
          title="Ownership & Commercial Terms (INR Only)"
          description="Select ownership type and fill corresponding commercial details."
          icon={IconCurrencyRupee}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              id="ownershipType"
              name="ownershipType"
              label="Ownership Type"
              required
              disabled={isEdit}
              options={OWNERSHIP_TYPE_OPTIONS}
              value={formik.values.ownershipType}
              onChange={formik.handleChange}
            />

            {formik.values.ownershipType === "COMPANY_OWNED" && (
              <>
                <SelectField
                  id="supplierId"
                  name="supplierId"
                  label="Supplier"
                  placeholder="Select supplier"
                  options={providers.map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))}
                  value={formik.values.supplierId}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="purchaseDate"
                  name="purchaseDate"
                  type="date"
                  label="Purchase Date"
                  value={formik.values.purchaseDate}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="invoiceNumber"
                  name="invoiceNumber"
                  label="Invoice Number"
                  value={formik.values.invoiceNumber}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="purchaseAmount"
                  name="purchaseAmount"
                  label="Purchase Amount (INR)"
                  placeholder="8500000.00"
                  value={formik.values.purchaseAmount}
                  onChange={formik.handleChange}
                />
              </>
            )}

            {formik.values.ownershipType === "RENTED" && (
              <>
                <SelectField
                  id="rentalVendorId"
                  name="rentalVendorId"
                  label="Rental Vendor"
                  placeholder="Select rental vendor"
                  options={providers.map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))}
                  value={formik.values.rentalVendorId}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="agreementReference"
                  name="agreementReference"
                  label="Agreement Reference"
                  value={formik.values.agreementReference}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="agreementStart"
                  name="agreementStart"
                  type="date"
                  label="Agreement Start"
                  value={formik.values.agreementStart}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="agreementEnd"
                  name="agreementEnd"
                  type="date"
                  label="Agreement End"
                  value={formik.values.agreementEnd}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="rateAmount"
                  name="rateAmount"
                  label="Rental Rate (INR)"
                  placeholder="85000.00"
                  value={formik.values.rateAmount}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="billingBasis"
                  name="billingBasis"
                  label="Billing Basis"
                  options={BILLING_BASIS_OPTIONS}
                  value={formik.values.billingBasis}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="mobilizationCharge"
                  name="mobilizationCharge"
                  label="Mobilization Charge (INR)"
                  value={formik.values.mobilizationCharge}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="depositAmount"
                  name="depositAmount"
                  label="Security Deposit (INR)"
                  value={formik.values.depositAmount}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="fuelResponsibility"
                  name="fuelResponsibility"
                  label="Fuel Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.fuelResponsibility}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="operatorResponsibility"
                  name="operatorResponsibility"
                  label="Operator Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.operatorResponsibility}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="maintenanceResponsibility"
                  name="maintenanceResponsibility"
                  label="Maintenance Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.maintenanceResponsibility}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="transportResponsibility"
                  name="transportResponsibility"
                  label="Transport Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.transportResponsibility}
                  onChange={formik.handleChange}
                />
              </>
            )}

            {(formik.values.ownershipType === "CLIENT_PROVIDED" ||
              formik.values.ownershipType === "SUBCONTRACTOR_PROVIDED") && (
              <>
                <SelectField
                  id="providingVendorId"
                  name="providingVendorId"
                  label="Providing Party"
                  placeholder="Select provider"
                  options={providers.map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))}
                  value={formik.values.providingVendorId}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="authorizationReference"
                  name="authorizationReference"
                  label="Work Order / Authorization Ref"
                  value={formik.values.authorizationReference}
                  onChange={formik.handleChange}
                />
                <InputField
                  id="availabilityStart"
                  name="availabilityStart"
                  type="date"
                  label="Availability Start"
                  value={formik.values.availabilityStart}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="fuelResponsibility"
                  name="fuelResponsibility"
                  label="Fuel Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.fuelResponsibility}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="operatorResponsibility"
                  name="operatorResponsibility"
                  label="Operator Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.operatorResponsibility}
                  onChange={formik.handleChange}
                />
                <SelectField
                  id="maintenanceResponsibility"
                  name="maintenanceResponsibility"
                  label="Maintenance Responsibility"
                  options={RESPONSIBILITY_OPTIONS}
                  value={formik.values.maintenanceResponsibility}
                  onChange={formik.handleChange}
                />
              </>
            )}
          </div>
        </FormSection>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => navigate(-1)} className="btn btn-outline">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isMutating}>
            {isMutating ? "Saving..." : isEdit ? "Save Draft" : "Create Draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
