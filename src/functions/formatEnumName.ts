export function formatEnumName(name: string): string {
  // Replace underscores with spaces and trim whitespace
  let result = name.replace(/_/g, ' ').trim();
  
  // Convert to title case (first letter of each word uppercase)
  return result.replace(/\w\S*/g, (txt) => 
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}