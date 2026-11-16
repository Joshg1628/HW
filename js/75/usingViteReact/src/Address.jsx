
import './Addess.css' // import Address component CSS
export default function Address(props) {

    const { street, city } = props // destructure street and city from props
    const style = { fontFamily: 'cursive', color: 'blue' } // define style object for inline styling
  return (
    <div style={style}>
      <h2>Address Component</h2>
      <p>Street: {street}</p>
      <p>City: {city}</p>
    </div>
  )
}
