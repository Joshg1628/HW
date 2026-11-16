
import './App.css'
import Address from './Address' // import Address component from Address.jsx
import Counter from './Counter' // import Counter component from Counter.jsx

function App() { // app component


  const address = { street: "123 Main St", city: "New York" } // define address object
  return (
    <>
    <h1>Hello Vite + React</h1>
      <Address street={address.street} city={address.city} /> 
      <Counter />
    </>
  )

}

export default App
