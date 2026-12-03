import RepeatableCardStep from "../../components/RepeatableCardStep.jsx";

const EMPTY_SECRETARY = {
  fullName: "",
  nicPassport: "",
  address: "",
  city: "",
  province: "",
  district: "",
  dsOffice: "",
  email: "",
  phone: "",
  registrationNo: "",
};

const SECRETARY_FIELDS = [
  { name: "fullName", label: "Full Name", type: "text" },
  { name: "nicPassport", label: "NIC / Passport", type: "text" },
  { name: "address", label: "Address", type: "text" },
  { name: "city", label: "City", type: "text" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone", type: "tel" },
  {
    name: "registrationNo",
    label: "Registration No",
    type: "text",
    optional: true,
  },
];

const SECRETARY_COLUMNS = [
  { key: "fullName", label: "Full Name" },
  { key: "nicPassport", label: "NIC / Passport" },
  { key: "registrationNo", label: "Registration No" },
  {
    key: "location",
    label: "Location",
    render: (s) => [s.city, s.district].filter(Boolean).join(", ") || "—",
  },
  {
    key: "contact",
    label: "Contact",
    render: (s) => [s.email, s.phone].filter(Boolean).join(" / ") || "—",
  },
];

export default function Step4Secretary({ formData, onSaveList, showToast }) {
  return (
    <RepeatableCardStep
      title="Company Secretary"
      singularLabel="Company Secretary"
      dataKey="secretaries"
      items={formData.secretaries || []}
      emptyDraft={EMPTY_SECRETARY}
      fields={SECRETARY_FIELDS}
      columns={SECRETARY_COLUMNS}
      onSaveList={onSaveList}
      showToast={showToast}
    />
  );
}
