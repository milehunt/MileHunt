const INDIA_STATES = [
  'Andaman & Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
] as const;

const CITY_STATES: Record<string, (typeof INDIA_STATES)[number]> = {
  agartala: 'Tripura', agra: 'Uttar Pradesh', ahmedabad: 'Gujarat',
  ajmer: 'Rajasthan', allahabad: 'Uttar Pradesh', prayagraj: 'Uttar Pradesh',
  amritsar: 'Punjab', aurangabad: 'Maharashtra', bengaluru: 'Karnataka',
  bangalore: 'Karnataka', bhopal: 'Madhya Pradesh', bhubaneswar: 'Odisha',
  chandigarh: 'Chandigarh', chennai: 'Tamil Nadu', coimbatore: 'Tamil Nadu',
  dehradun: 'Uttarakhand', delhi: 'Delhi', noida: 'Uttar Pradesh',
  gurugram: 'Haryana', gurgaon: 'Haryana', faridabad: 'Haryana',
  ghaziabad: 'Uttar Pradesh', goa: 'Goa', guwahati: 'Assam',
  hyderabad: 'Telangana', indore: 'Madhya Pradesh', jaipur: 'Rajasthan',
  jammu: 'Jammu & Kashmir', jamshedpur: 'Jharkhand', jodhpur: 'Rajasthan',
  kanpur: 'Uttar Pradesh', kochi: 'Kerala', kolkata: 'West Bengal',
  kozhikode: 'Kerala', lucknow: 'Uttar Pradesh', ludhiana: 'Punjab',
  madurai: 'Tamil Nadu', mangaluru: 'Karnataka', mangalore: 'Karnataka',
  meerut: 'Uttar Pradesh', mumbai: 'Maharashtra', mysuru: 'Karnataka',
  nagpur: 'Maharashtra', nashik: 'Maharashtra', patna: 'Bihar',
  pondicherry: 'Puducherry', puducherry: 'Puducherry', pune: 'Maharashtra',
  raipur: 'Chhattisgarh', ranchi: 'Jharkhand', shimla: 'Himachal Pradesh',
  surat: 'Gujarat', thane: 'Maharashtra', thiruvananthapuram: 'Kerala',
  trivandrum: 'Kerala', udaipur: 'Rajasthan', vadodara: 'Gujarat',
  varanasi: 'Uttar Pradesh', vijayawada: 'Andhra Pradesh', visakhapatnam: 'Andhra Pradesh',
  vizag: 'Andhra Pradesh', warangal: 'Telangana',
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');

export function parseIndiaLocation(location: string) {
  const parts = location.split(',').map((part) => part.trim()).filter(Boolean);
  const city = parts[0] ?? '';
  const normalizedParts = parts.map(normalize);
  const state = INDIA_STATES.find((candidate) => {
    const normalizedCandidate = normalize(candidate);
    return normalizedParts.some((part) => part === normalizedCandidate) ||
      (candidate === 'Dadra and Nagar Haveli and Daman and Diu' && normalizedParts.some((part) => ['dadranagarhaveli', 'damananddiu', 'daman'].includes(part))) ||
      (candidate === 'Jammu & Kashmir' && normalizedParts.some((part) => part === 'jammukashmir'));
  }) ?? CITY_STATES[normalize(city)];

  return { city, state: state ?? '' };
}
