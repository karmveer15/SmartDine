
import { useEffect, useState } from 'react'

function Waiter({ onBack }) {
  const [orders, setOrders] = useState([])

  async function fetchOrders() {
    try {
      const response = await fetch('http://localhost:5000/api/orders')
      const data = await response.json()

      if (response.ok) {
        setOrders(data)
      }
    } catch (error) {
      console.error('Waiter orders loading error:', error)
    }
  }

  useEffect(() => {
    fetchOrders()

    const interval = setInterval(fetchOrders, 5000)

    return () => clearInterval(interval)
  }, [])

  const readyOrders = orders.filter(
    order => order.status === 'Ready'
  )

  async function markAsServed(orderId) {
    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${orderId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: 'Served'
          })
        }
      )

      const data = await response.json()

      if (response.ok) {
        alert('Order marked as Served!')
        fetchOrders()
      } else {
        alert(data.message || 'Unable to update order')
      }
    } catch (error) {
      console.error(error)
      alert('Server connection error')
    }
  }

  return (
    <div style={{ padding: '25px', fontFamily: 'Arial' }}>
      <button onClick={onBack}>
        ← Back to Home
      </button>

      <h1>Waiter Dashboard</h1>
      <p>Manage ready orders and serve customers.</p>

      <h2>Ready Orders ({readyOrders.length})</h2>

      {readyOrders.length === 0 ? (
        <p>No orders are waiting to be served.</p>
      ) : (
        readyOrders.map(order => (
          <div
            key={order.id}
            style={{
              border: '1px solid #ccc',
              borderRadius: '10px',
              padding: '20px',
              marginBottom: '15px'
            }}
          >
            <h3>Order: {order.id}</h3>
            <p>Table: {order.table}</p>
            <p>Status: <strong>{order.status}</strong></p>

            <h4>Food Items</h4>

            {order.items.map((item, index) => (
              <p key={index}>
                {item.name} × {item.quantity}
              </p>
            ))}

            <h3>Total: ₹{Number(order.total).toFixed(2)}</h3>

            <button
              onClick={() => markAsServed(order.id)}
              style={{
                background: '#15803d',
                color: 'white',
                padding: '10px 18px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              Mark as Served
            </button>
          </div>
        ))
      )}
    </div>
  )
}

export default Waiter

