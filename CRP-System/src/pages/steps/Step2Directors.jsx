import RepeatableCardStep from "../../components/RepeatableCardStep.jsx";

const EMPTY_DIRECTOR = {
  fullName: "",
  nicPassport: "",
  nationality: "",
  dob: "",
  residentialAddress: "",
  city: "",
  province: "",
  district: "",
  dsOffice: "",
  email: "",
  phone: "",
};

const DIRECTOR_FIELDS = [
  { name: "fullName", label: "Full Name", type: "text" },
  { name: "nicPassport", label: "NIC / Passport", type: "text" },
  { name: "nationality", label: "Nationality", type: "text" },
  { name: "dob", label: "Date of Birth", type: "date" },
  { name: "residentialAddress", label: "Residential Address", type: "text" },
  { name: "city", label: "City", type: "text" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone", type: "tel" },
];

const DIRECTOR_COLUMNS = [
  { key: "fullName", label: "Full Name" },
  { key: "nicPassport", label: "NIC / Passport" },
  { key: "nationality", label: "Nationality" },
  {
    key: "location",
    label: "Location",
    render: (d) => [d.city, d.district].filter(Boolean).join(", ") || "—",
  },
  {
    key: "contact",
    label: "Contact",
    render: (d) => [d.email, d.phone].filter(Boolean).join(" / ") || "—",
  },
];

export default function Step2Directors({ formData, onSaveList, showToast }) {
  return (
    <RepeatableCardStep
      title="Directors"
      singularLabel="Director"
      dataKey="directors"
      items={formData.directors || []}
      emptyDraft={EMPTY_DIRECTOR}
      fields={DIRECTOR_FIELDS}
      columns={DIRECTOR_COLUMNS}
      onSaveList={onSaveList}
      showToast={showToast}
    />
  );
}
