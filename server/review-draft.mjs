// Both the static review desk and the workspace service accept the same finite tool contract.
export const draftDestinations = ['Team brief', 'Review inbox']

export function editedArguments(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  if (Object.keys(value).some(key => !['source','destination','includeQuotes','instructions'].includes(key))) return null
  const source = typeof value.source === 'string' ? value.source.trim() : ''
  const instructions = typeof value.instructions === 'string' ? value.instructions.trim() : ''
  if (!source || source.length > 100 || !instructions || instructions.length > 2400 ||
      !draftDestinations.includes(value.destination) || typeof value.includeQuotes !== 'boolean') return null
  return {source, destination:value.destination, includeQuotes:value.includeQuotes, instructions}
}

export function saveEditedDraft(args) {
  return {source:args.source, destination:args.destination, includeQuotes:args.includeQuotes, body:args.instructions}
}
