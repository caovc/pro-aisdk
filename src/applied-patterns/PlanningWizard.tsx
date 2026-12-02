import { usePlanningRecord } from '../planning/record'
import { Artifact } from '../artifact-patterns/surface'
import { saveFile } from '../artifact-patterns/files'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { editAnswer, emptyDraft, moderatorPrompts, nextStage, planDocument, satisfied, stages, type Mode } from './levee'

export function PlanningWizard({ mode }: { mode: Mode }) {
  const [draft, save, loaded] = usePlanningRecord('applied.levee.' + mode + '.v1', emptyDraft)
  const { active, answers, completed, followup } = draft
  const sections = stages[mode], stage = sections[active]
  const intro = mode === 'brand' && active === 0 && !followup
  const fields = intro ? stage.fields.slice(0, 3) : stage?.fields || []
  const title = mode === 'brand' ? 'Brand strategy wizard' : 'User research wizard'
  const passed = stage?.fields.filter(field => satisfied(field, answers)).length || 0
  const complete = completed === sections.length
  function update(key: string, value: string) { save(current => editAnswer(mode, current, key, value)) }
  function openStep(index: number) {
    save(current => index <= current.completed ? { ...current, active: index } : current)
  }
  return <Artifact title={title} workspace><div className="fwp-ra-levee">
    <aside aria-label="Plan progress">
      <ol aria-label="Plan sections">{sections.map((section, index) => {
        const parts = section.fields.filter(field => satisfied(field, answers)).length
        const percentage = Math.round(parts / section.fields.length * 100)
        return <li key={section.title}><Button variant="ghost" type="button" disabled={!loaded || index > completed}
          aria-current={index === active ? 'step' : undefined} onClick={() => openStep(index)}>
          <span className="levee-marker">{index < completed ? '✓' : index + 1}</span>
          <span>{section.title}<small>{index < completed ? 'Confirmed' : index > completed ? 'Locked' : percentage + '% ready'}</small></span>
        </Button></li>
      })}</ol>
      {stage && <section className="levee-checks" aria-label="Stage requirements">
        <strong>Stage requirements</strong><small>{passed} of {stage.fields.length} ready</small>
        <ul>{stage.fields.map(field => <li key={field.key}><span aria-label={satisfied(field, answers) ? 'Ready' : 'Pending'}>{satisfied(field, answers) ? '✓' : '○'}</span> {field.criterion}</li>)}</ul>
      </section>}
    </aside>
    {stage ? <section className="levee-stage"><header><h4>{stage.title}</h4><p>{stage.instruction}</p></header>
      <form className="fwt-form" onSubmit={event => { event.preventDefault(); save(current => nextStage(mode, current)) }}>
        {mode === 'brand' && active === 0 && followup && <p className="levee-context">How should {answers.name} express its mission in {answers.industry.toLowerCase()}?</p>}
        {mode === 'brand' && active === 1 && <p className="levee-context">Who most needs {answers.name} to deliver on “{answers.mission}”?</p>}
        {mode === 'research' && active === 2 && <p className="levee-context">{answers.method} with {answers.audience} about {answers.product}</p>}
        {mode === 'research' && active === 2 && <Button size="sm" variant="outline" type="button" onClick={() => update('guide', moderatorPrompts(answers))}>{answers.guide ? 'Regenerate suggested prompts' : 'Suggest moderator prompts'}</Button>}
        {fields.map(field => <label key={field.key}>{field.label}
          {field.choices ? <NativeSelect size="sm" required value={answers[field.key] || ''} onChange={e => update(field.key, e.target.value)}>
            <NativeSelectOption value="">Choose one</NativeSelectOption>
            {field.choices.map(choice => <NativeSelectOption key={choice}>{choice}</NativeSelectOption>)}
          </NativeSelect> : field.kind === 'long' || field.kind === 'list'
            ? <Textarea rows={field.kind === 'list' ? 3 : 2} required maxLength={2000} placeholder={field.placeholder} value={answers[field.key] || ''} onChange={e => update(field.key, e.target.value)} />
            : <Input required maxLength={180} placeholder={field.placeholder} value={answers[field.key] || ''} onChange={e => update(field.key, e.target.value)} />}
        </label>)}
        <Button type="submit" className="fwt-primary" disabled={!loaded || fields.some(field => !satisfied(field, answers))}>
          {active === sections.length - 1 ? 'Build the plan' : 'Continue'}
        </Button>
        {complete && <Button variant="outline" type="button" onClick={() => openStep(sections.length)}>View completed plan</Button>}
      </form>
    </section> : <section className="levee-stage" aria-label="Plan result"><header><h4>Plan ready</h4><p>{answers.name}</p></header>
      <div className="fwt-form"><p className="fwt-prose">{planDocument(mode, draft)}</p>
        <Button variant="outline" onClick={() => saveFile(mode + '-plan.md', planDocument(mode, draft), 'text/markdown')}>Download plan</Button>
      </div></section>}
  </div></Artifact>
}
