import { useEffect, useState } from 'react'
import './App.css'
import Header from './Header'
import Conversion from './Conversion'
import NoConversion from './NoConversion'

function App() {

  const [currencies, setCurrencies] = useState()
  const [amount, setAmount] = useState(1)
  const [fromCurrency, setFromCurrency] = useState('')
  const [toCurrency, setToCurrency] = useState('')
  const [rate, setRate] = useState(null)

  useEffect(() => {
   (async () => { // make it async, actual useEffect cannot be async directly
     try {
       const response = await fetch('https://api.frankfurter.dev/v1/currencies')
       if (!response.ok) {
         throw new Error('Network response was not ok')
       }
       const currencies = await response.json()
       setCurrencies(currencies)
       console.log(currencies)
     } catch (error) {
       console.error(error)
     }
   })()
  }, [])

  useEffect(() => {

    if (!toCurrency || !fromCurrency) {
      return;
    }
   (async () => {
    try {
      
        const response = await fetch(`https://api.frankfurter.dev/v2/rate/${fromCurrency}/${toCurrency}`)
        if (!response.ok) {
          throw new Error('Network response was not ok')
        }

        
        const rateData = await response.json();
        console.log(rateData);
        setRate(rateData.rate);

    } catch (error) {
      console.error(error)
    }
   })()
    
  }, [fromCurrency, toCurrency])

  const currencyOptions = currencies ? Object.entries(currencies).map(([k, v]) => <option value={k} key={k}>{k}-{v}</option>) : null;
  // ternary operator to generate currency options for the select elements, .map will destructure the key and value from the currencies object entries and populate thge <option> elements with the currency code and name
  
  const hasConversion = fromCurrency && toCurrency && amount;
  return (
    <>
      <Header /> 
      <div>
        <select value={fromCurrency} onChange={e => setFromCurrency(e.target.value)}>
          <option hidden>from</option>
          {currencyOptions}
        </select>

        <select value={toCurrency} onChange={e => setToCurrency(e.target.value)}>
          <option hidden>to</option>
          {currencyOptions}
        </select>

        <input type="number" step="0.01" placeholder="Amount" value={amount} onChange={e => setAmount(e.target.value)} />
                {hasConversion ? <Conversion to={toCurrency} from={fromCurrency} amount={amount} rate={rate}/> : <NoConversion />}
    
      </div>
    </>
  )
}

export default App
