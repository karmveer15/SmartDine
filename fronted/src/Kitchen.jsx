
import { useState, useEffect } from 'react'

function Kitchen({ onBack }) {
  const [orders, setOrders] = useState([])

  async function fetchOrders() {
    try {
      const response = await fetch('http://localhost:5000/api/orders')
      const data = await response.json()

      if (response.ok) {
        setOrders(data)
      }
    } catch (error) {
      console.error('Kitchen orders loading error:', error)
    }
  }

  useEffect(() => {
    fetchOrders()

    const interval = setInterval(fetchOrders, 5000)

    return () => clearInterval(interval)
  }, [])

  async function updateStatus(orderId, newStatus) {
    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${orderId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status: newStatus })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Status update failed')
      }

      setOrders(previous =>
        previous.map(order =>
          order.id === orderId ? data.order : order
        )
      )

      alert('Order status updated!')

    } catch (error) {
      console.error(error)
      alert('Unable to update order status.')
    }
  }

  const activeOrders = orders.filter(order =>
    ['Pending', 'Preparing', 'Ready'].includes(order.status)
  )

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f1f5f9',
      padding: '25px'
    }}>

      {/* Back Button */}
      <button
        onClick={onBack}
        style={{
          display: 'block',
          padding: '12px 20px',
          background: '#172554',
          color: 'white',
          border: 'none',
          borderRadius: '7px',
          cursor: 'pointer',
          marginBottom: '20px',
          fontWeight: 'bold'
        }}
      >
        ← Back to Home
      </button>

      <h1>👨‍🍳 SmartDine Kitchen Dashboard</h1>
      <p>Manage incoming restaurant orders.</p>

      <h2>Active Orders ({activeOrders.length})</h2>

      {activeOrders.length === 0 ? (
        <p>No active orders right now.</p>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '20px'
        }}>

          {activeOrders.map(order => (
            <div key={order.id} style={{
              background: 'white',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid #ddd'
            }}>

              <h2>Order: {order.id}</h2>
              <h3>Table: {order.table}</h3>

              <p>
                Status: <strong>{order.status}</strong>
              </p>

              <hr />

              <h3>Food Items</h3>

              {order.items.map((item, index) => (
                <p key={index}>
                  {item.name || item.food_name} × {item.quantity}
                </p>
              ))}

              <h3>Total: ₹{order.total}</h3>

              {order.status === 'Pending' && (
                <button
                  onClick={() => updateStatus(order.id, 'Preparing')}
                  style={{
                    padding: '10px 15px',
                    background: '#2563eb',
                    color: 'white',
                    border: 'none',
                    borderRadius: '7px',
                    cursor: 'pointer'
                  }}
                >
                  Start Preparing
                </button>
              )}

              {order.status === 'Preparing' && (
                <button
                  onClick={() => updateStatus(order.id, 'Ready')}
                  style={{
                    padding: '10px 15px',
                    background: '#16a34a',
                    color: 'white',
                    border: 'none',
                    borderRadius: '7px',
                    cursor: 'pointer'
                  }}
                >
                  Mark as Ready
                </button>
              )}

              {order.status === 'Ready' && (
                <p style={{
                  color: '#15803d',
                  fontWeight: 'bold'
                }}>
                  ✅ Food is Ready!
                </p>
              )}

            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Kitchen
