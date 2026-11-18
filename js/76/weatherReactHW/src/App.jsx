import { useState } from 'react'
import { useEffect } from 'react'
import './App.css'
import Header from './Header';
import WeatherDisplay from './WeatherDisplay';
function App() {

  const [weather, setWeather] = useState([]);
  const [zip, setZip] = useState('');
  const key = '9fd0a5d9c3b0881ddd2e6eec8facf726';

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?zip=${zip}&appid=${key}&units=imperial&lang=he`);
        if (!response.ok) {
          throw new Error(`${response.status} - ${response.statusText}`);
        }
        const result = await response.json();
        console.log(result);
        setWeather(result);
      }
      catch (e) {
        console.error('ooops', e);
      }
    })();
  }, [zip]);

  return (
    <>
      <Header zip={zip} setZip={setZip} />
      <WeatherDisplay weather={weather} />
    </>
  )
}

export default App
