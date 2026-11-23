(function () {
  "use strict";

  // District and Province mapping
  const provinceByDistrict = {
    "Ampara": "Eastern",
    "Anuradhapura": "North Central",
    "Badulla": "Uva",
    "Batticaloa": "Eastern",
    "Colombo": "Western",
    "Galle": "Southern",
    "Gampaha": "Western",
    "Hambantota": "Southern",
    "Jaffna": "Northern",
    "Kalutara": "Western",
    "Kandy": "Central",
    "Kegalle": "Sabaragamuwa",
    "Kilinochchi": "Northern",
    "Kurunegala": "North Western",
    "Mannar": "Northern",
    "Matale": "Central",
    "Matara": "Southern",
    "Monaragala": "Uva",
    "Mullaitivu": "Northern",
    "Nuwara Eliya": "Central",
    "Polonnaruwa": "North Central",
    "Puttalam": "North Western",
    "Ratnapura": "Sabaragamuwa",
    "Trincomalee": "Eastern",
    "Vavuniya": "Northern"
  };

  // DS Offices by District
  const ds = {
    "Ampara": "Ampara,Addalaichenai,Akkaraipattu,Alayadivembu,Damana,Dehiattakandiya,Kalmunai,Lahugala,Mahaoya,Navithanveli,Nintavur,Padiyathalawa,Samanthurai,Thirukkovil,Uhana",
    "Anuradhapura": "Anuradhapura,Galnewa,Galenbindunuwewa,Horowpothana,Ipalogama,Kahatagasdigiliya,Kebithigollewa,Kekirawa,Mahavilachchiya,Medawachchiya,Mihinthale,Nochchiyagama,Padaviya,Palagala,Palugaswewa,Rajanganaya,Rambewa,Thalawa,Thirappane",
    "Badulla": "Badulla,Bandarawela,Ella,Hali-Ela,Haputale,Kandaketiya,Lunugala,Mahiyanganaya,Meegahakiula,Passara,Rideemaliyadda,Soranathota,Uva Paranagama,Welimada",
    "Batticaloa": "Batticaloa,Eravur Pattu,Eravur Town,Kattankudy,Koralai Pattu,Manmunai North,Manmunai South,Porativu Pattu",
    "Colombo": "Colombo,Dehiwala,Homagama,Kaduwela,Kesbewa,Kolonnawa,Maharagama,Moratuwa,Padukka,Ratmalana,Seethawaka,Sri Jayawardenepura Kotte,Thimbirigasyaya",
    "Galle": "Akmeemana,Ambalangoda,Baddegama,Balapitiya,Bentota,Elpitiya,Galle Four Gravets,Habaraduwa,Imaduwa,Karandeniya,Nagoda,Neluwa,Thawalama,Yakkalamulla",
    "Gampaha": "Attanagalla,Biyagama,Divulapitiya,Dompe,Gampaha,Ja-Ela,Katana,Kelaniya,Mahara,Minuwangoda,Mirigama,Negombo,Wattala",
    "Hambantota": "Ambalantota,Angunakolapelessa,Beliatta,Hambantota,Katuwana,Lunugamvehera,Okewela,Sooriyawewa,Tangalle,Tissamaharama,Weeraketiya",
    "Jaffna": "Delft,Island North,Island South,Jaffna,Karainagar,Nallur,Thenmaradchi,Vadamaradchi East,Vadamaradchi North,Vadamaradchi South-West,Valikamam East,Valikamam North,Valikamam South,Valikamam South-West,Valikamam West",
    "Kalutara": "Agalawatta,Bandaragama,Beruwala,Bulathsinhala,Dodangoda,Horana,Ingiriya,Kalutara,Madurawela,Mathugama,Millaniya,Palindanuwara,Panadura,Walallavita",
    "Kandy": "Akurana,Delthota,Doluwa,Ganga Ihala Korale,Harispattuwa,Kandy Four Gravets,Kundasale,Medadumbara,Minipe,Panvila,Pasbage Korale,Pathadumbara,Pathahewaheta,Poojapitiya,Thumpane,Udadumbara,Udunuwara,Yatinuwara",
    "Kegalle": "Aranayaka,Bulathkohupitiya,Dehiovita,Deraniyagala,Galigamuwa,Kegalle,Mawanella,Rambukkana,Ruwanwella,Warakapola,Yatiyanthota",
    "Kilinochchi": "Kandavalai,Karachchi,Pachchilaipalli,Poonakary",
    "Kurunegala": "Alawwa,Ambanpola,Bamunakotuwa,Bingiriya,Ganewatta,Giribawa,Ibbagamuwa,Kuliyapitiya East,Kuliyapitiya West,Kurunegala,Mahawa,Narammala,Nikaweratiya,Panduwasnuwara,Pannala,Polgahawela,Wariyapola",
    "Mannar": "Madhu,Mannar Town,Manthai West,Musalai,Nanaddan",
    "Matale": "Ambanganga Korale,Dambulla,Galewela,Laggala-Pallegama,Matale,Naula,Pallepola,Rattota,Ukuwela,Wilgamuwa,Yatawatta",
    "Matara": "Akuressa,Athuraliya,Devinuwara,Dickwella,Hakmana,Kamburupitiya,Matara Four Gravets,Mulatiyana,Pasgoda,Pitabeddara,Thihagoda,Weligama",
    "Monaragala": "Badalkumbura,Bibile,Buttala,Kataragama,Madulla,Medagama,Monaragala,Sevanagala,Siyambalanduwa,Thanamalwila,Wellawaya",
    "Mullaitivu": "Manthai East,Maritimepattu,Oddusuddan,Puthukudiyiruppu,Thunukkai,Welioya",
    "Nuwara Eliya": "Ambagamuwa,Hanguranketha,Kothmale,Nuwara Eliya,Walapane",
    "Polonnaruwa": "Dimbulagala,Elahera,Hingurakgoda,Lankapura,Medirigiriya,Thamankaduwa,Welikanda",
    "Puttalam": "Anamaduwa,Arachchikattuwa,Chilaw,Dankotuwa,Kalpitiya,Karuwalagaswewa,Madampe,Mahakumbukkadawala,Mundel,Nattandiya,Pallama,Puttalam,Vanathavilluwa",
    "Ratnapura": "Ayagama,Balangoda,Eheliyagoda,Elapatha,Embilipitiya,Godakawela,Imbulpe,Kahawatta,Kalawana,Kuruwita,Nivithigala,Opanayaka,Pelmadulla,Ratnapura,Weligepola",
    "Trincomalee": "Gomarankadawala,Kantale,Kinniya,Kuchchaveli,Morawewa,Muttur,Padavi Sri Pura,Seruvila,Thambalagamuwa,Trincomalee Town and Gravets,Verugal",
    "Vavuniya": "Vavuniya North,Vavuniya South,Vengalacheddikulam"
  };

  const byId = id => document.getElementById("f_" + id);

  // Company name translation elements
  const company = byId("proposed_name_1");
  const si = byId("name_sinhala");
  const ta = byId("name_tamil");

  let translationTimer;

  async function translate(text, lang, target) {
    if (!text.trim()) {
      target.value = "";
      return;
    }

    try {
      const url =
        "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(text) +
        "&langpair=en|" + lang;

      const response = await fetch(url);
      if (!response.ok) return;

      const data = await response.json();
      if (data.responseStatus === 200 && target.dataset.source === text) {
        target.value = data.responseData.translatedText || "";
      }
    } catch (_) {
      // Translation is optional.
    }
  }

  if (company && si && ta) {
    const run = () => {
      const value = company.value.trim();
      si.dataset.source = value;
      ta.dataset.source = value;

      clearTimeout(translationTimer);
      translationTimer = setTimeout(() => {
        translate(value, "si", si);
        translate(value, "ta", ta);
      }, 450);
    };

    company.addEventListener("input", run);
    company.addEventListener("click", run);
    company.addEventListener("change", run);
    company.addEventListener("blur", run);
  }

  // Helper to find matching field inside a form/container by id suffix or name
  function findField(container, fieldName) {
    return (
      container.querySelector(`[id$="_${fieldName}"]`) ||
      container.querySelector(`[name="${fieldName}"]`) ||
      container.querySelector(`[data-field="${fieldName}"]`)
    );
  }

  // Province, District and DS Office dropdowns for any form/container
  function bindAddressGroup(province, district, office) {
    if (!district || !province || !office) return;

    function updateDistrictOptions() {
      const selectedProvince = province.value;
      const currentDistrict = district.value;

      Array.from(district.options).forEach(option => {
        if (!option.value) return;

        const correctProvince =
          provinceByDistrict[option.value] === selectedProvince;

        option.hidden = !correctProvince;
        option.disabled = !correctProvince;
      });

      if (
        currentDistrict &&
        provinceByDistrict[currentDistrict] !== selectedProvince
      ) {
        district.value = "";
      }

      updateOffices();
    }

    function updateOffices() {
      const selectedDistrict = district.value;
      const oldOffice = office.value;

      if (office.tagName === "SELECT") {
        office.innerHTML = '<option value="">Select...</option>';

        (ds[selectedDistrict] || "")
          .split(",")
          .filter(Boolean)
          .forEach(name => {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            office.appendChild(option);
          });

        if (oldOffice) {
          office.value = oldOffice;
        }
      }
    }

    district.addEventListener("change", updateOffices);
    province.addEventListener("change", updateDistrictOptions);

    // Initialize existing saved values
    updateDistrictOptions();
  }

  function setupAddressDropdowns() {
    // 1. Check forms/containers first (supports multiple forms on a page)
    const containers = Array.from(document.querySelectorAll("form, .glass, .step-container"));
    let matchedAny = false;

    containers.forEach(container => {
      const province = findField(container, "province");
      const district = findField(container, "district");
      const office = findField(container, "ds_office");

      if (province && district && office) {
        bindAddressGroup(province, district, office);
        matchedAny = true;
      }
    });

    // 2. Fallback to standard f_province / f_district / f_ds_office IDs
    if (!matchedAny) {
      bindAddressGroup(byId("province"), byId("district"), byId("ds_office"));
    }
  }

  setupAddressDropdowns();
})();