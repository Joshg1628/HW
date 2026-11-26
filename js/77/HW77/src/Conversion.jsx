import React from 'react'
function Conversion({ to, from, amount, rate }) {
    return (
        <>
            <div>{amount} {from} = {rate * amount} {to}</div>

            <h5>1 {from} = {rate} {to}</h5>
        </>
    )
}

export default Conversion