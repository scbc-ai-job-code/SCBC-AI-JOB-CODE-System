import RepeatableCardStep from "../../components/RepeatableCardStep.jsx";

const EMPTY_STAKEHOLDER = {
  fullName: "",
  nicPassport: "",
  nationality: "",
  address: "",
  city: "",
  province: "",
  district: "",
  dsOffice: "",
  numberOfShares: "",
  shareType: "",
};

const STAKEHOLDER_FIELDS = [
  { name: "fullName", label: "Full Name", type: "text" },
  { name: "nicPassport", label: "NIC / Passport", type: "text" },
  { name: "nationality", label: "Nationality", type: "text" },
  { name: "address", label: "Address", type: "text" },
  { name: "city", label: "City", type: "text" },
  { name: "numberOfShares", label: "Number of Shares", type: "number" },
  {
    name: "shareType",
    label: "Share Type",
    type: "select",
    options: ["Ordinary", "Preference", "Redeemable Preference", "Founder"],
  },
];

const STAKEHOLDER_COLUMNS = [
  { key: "fullName", label: "Full Name" },
  { key: "nicPassport", label: "NIC / Passport" },
  { key: "numberOfShares", label: "Shares" },
  { key: "shareType", label: "Share Type" },
  {
    key: "location",
    label: "Location",
    render: (s) => [s.city, s.district].filter(Boolean).join(", ") || "—",
  },
];

export default function Step3Stakeholders({
  formData,
  onSaveList,
  showToast,
}) {
  return (
    <RepeatableCardStep
      title="Stakeholders"
      singularLabel="Stakeholder"
      dataKey="stakeholders"
      items={formData.stakeholders || []}
      emptyDraft={EMPTY_STAKEHOLDER}
      fields={STAKEHOLDER_FIELDS}
      columns={STAKEHOLDER_COLUMNS}
      onSaveList={onSaveList}
      showToast={showToast}
    />
  );
}
