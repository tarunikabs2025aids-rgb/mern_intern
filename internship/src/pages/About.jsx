import Count from '../hooks/Count'
import Parent from '../components/Parent'
import { StudentsContext } from '../StudentsContext'
import SendMessage from '@/services/SendMessage'

const About = () => {
  return (
    <div>
      <SendMessage/>
      <StudentsContext.Provider value="Tarunika">
        <Parent />
      </StudentsContext.Provider>
      <Count />
    </div>
  )
}

export default About