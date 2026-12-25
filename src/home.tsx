import { createRoot } from 'react-dom/client'
import { HomeChat } from '../components/HomeChat'

const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language
createRoot(document.getElementById('root')!).render(<HomeChat lang={asked.startsWith('ru') ? 'ru' : 'en'} />)
