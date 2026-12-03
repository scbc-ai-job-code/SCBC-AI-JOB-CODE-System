import RepeatableCardStep from "../../components/RepeatableCardStep.jsx";

const EMPTY_BENEFICIAL_OWNER = {
  fullName: "",
  nicPassport: "",
  nationality: "",
  address: "",
  province: "",
  district: "",
  dsOffice: "",
  ownershipPercent: "",
  natureOfControl: "",
};

const BENEFICIAL_FIELDS = [
  { name: "fullName", label: "Full Name", type: "text" },
  { name: "nicPassport", label: "NIC / Passport", type: "text" },
  { name: "nationality", label: "Nationality", type: "text" },
  { name: "address", label: "Address", type: "text" },
  {
    name: "ownershipPercent",
    label: "Ownership (%)",
    type: "number",
    min: 0,
    max: 100,
    step: "0.01",
  },
  {
    name: "natureOfControl",
    label: "Nature of Control",
    type: "select",
    options: [
      "Direct Shareholding",
      "Indirect Shareholding",
      "Voting Rights",
      "Board Appointment / Removal",
      "Significant Influence or Control",
    ],
  },
];

const BENEFICIAL_COLUMNS = [
  { key: "fullName", label: "Full Name" },
  { key: "nicPassport", label: "NIC / Passport" },
  {
    key: "ownershipPercent",
    label: "Ownership",
    render: (b) =>
      b.ownershipPercent !== undefined && b.ownershipPercent !== ""
        ? `${b.ownershipPercent}%`
        : "—",
  },
  { key: "natureOfControl", label: "Nature of Control" },
  {
    key: "location",
    label: "Location",
    render: (b) => [b.dsOffice, b.district].filter(Boolean).join(", ") || "—",
  },
];

export default function Step5Beneficial({ formData, onSaveList, showToast }) {
  return (
    <RepeatableCardStep
      title="Beneficial Ownership"
      singularLabel="Beneficial Owner"
      dataKey="beneficialOwners"
      items={formData.beneficialOwners || []}
      emptyDraft={EMPTY_BENEFICIAL_OWNER}
      fields={BENEFICIAL_FIELDS}
      columns={BENEFICIAL_COLUMNS}
      onSaveList={onSaveList}
      showToast={showToast}
    />
  );
}
