import { useState } from 'react'
import { useEffect } from 'react'
export default function Counter() {
    const [count, setCount] = useState(5) // initialize state with 5, destructure count and setCount from useState

    useEffect(() => {
        console.log(`Count is: ${count}`)
    }, [count]) // log count whenever it changes
  return (
    <div>
      {count}
      <button onClick={() => setCount(count + 1)}>Increment</button>
      <button onClick={() => setCount(count - 1)}>Decrement</button>
    </div>
  )
}

