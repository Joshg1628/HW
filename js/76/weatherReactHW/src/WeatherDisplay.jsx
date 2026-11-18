export default function WeatherDisplay({ weather }) {
  return (
    <div className="weather">
      <div>{weather.name}</div>
      <img src={`https://openweathermap.org/img/w/${weather.weather[0].icon}.png`} alt={weather.weather[0].description} />
      <div>{weather.main.temp}°F</div>
      <div>{weather.weather[0].description}</div>
    </div>
  ); 
}
