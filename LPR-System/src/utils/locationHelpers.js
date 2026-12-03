import sriLankaData from '../config/sriLankaData.json';

export function getProvinces() {
  return Object.keys(sriLankaData.provinces);
}

export function getDistricts(province) {
  return sriLankaData.provinces[province]?.districts || [];
}

export function getDsDivisions(province, district) {
  return sriLankaData.dsDivisions?.[district] || [];
}

export function getGnDivisions(province, district, ds) {
  return sriLankaData.gnDivisions?.[ds] || [];
}
