import OptionGrid from './OptionGrid'
import StepPrompt from './StepPrompt'

const options = [
  { value: true, label: 'Yes, add to my plan' },
  { value: false, label: 'No, skip for now' },
]

export default function AccountSetupQuestion({ account, value, onChange }) {
  const question = `Would you like to add a setup guide for ${account} to your action plan?`
  return (
    <div className="mt-5 animate-fadeIn">
      <StepPrompt label={question} />
      <OptionGrid options={options} groupLabel={question} selectedValue={value} onChange={onChange} />
      <p className="mt-2 text-sm leading-relaxed text-primary-700">
        {value ? 'This adds instructions only. No account opens and no money moves here.'
          : 'You can add the guide later by updating your snapshot.'}
      </p>
    </div>
  )
}
