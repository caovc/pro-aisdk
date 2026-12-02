export type EditedArguments = {
  source:string; destination:'Team brief'|'Review inbox'; includeQuotes:boolean; instructions:string
}
export type SavedDraft = Omit<EditedArguments,'instructions'> & {body:string}
export const draftDestinations:EditedArguments['destination'][]
export function editedArguments(value:unknown):EditedArguments|null
export function saveEditedDraft(args:EditedArguments):SavedDraft
