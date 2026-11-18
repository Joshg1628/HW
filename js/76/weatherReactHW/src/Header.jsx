import React from 'react';
import { useState } from 'react';   
export default function Header({ zip, setZip }) {
  return (
    <header>
      <h1>Weather App</h1>
      <input
        id="zip"
        placeholder="enter zip"
        value={zip}
        onChange={e => setZip(e.target.value)}
      />
      <div className="noWeather">
        <div>please enter a zip code to see the weather in that location</div>
        
      </div>
    </header>
  );
}
