import Waiter from './Waiter.jsx'
import Kitchen from './kitchen.jsx'
import { useState, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import Admin from './Admin.jsx'
import Login from './Login.jsx'

function App() {
  const [showAdmin, setShowAdmin] = useState(false)
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false)
  const [showKitchen, setShowKitchen] = useState(false)
  const [showWaiter, setShowWaiter] = useState(false)
  const [cart, setCart] = useState({})
  const [order, setOrder] = useState(null)
  const [orders, setOrders] = useState([])
  const [foods, setFoods] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [feedbackRatings, setFeedbackRatings] = useState({})
  const [feedbackComments, setFeedbackComments] = useState({})
  const [submittedFeedback, setSubmittedFeedback] = useState({})
  const [orderSearch, setOrderSearch] = useState('')
  const [foodSearch, setFoodSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [priceSort, setPriceSort] = useState('Default')
  const [statusFilter, setStatusFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('All')
  const [availabilityFilter, setAvailabilityFilter] = useState('All')

  const tables = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06']

  const urlParams = new URLSearchParams(window.location.search)
  const tableNumber = urlParams.get('table') || 'T01'

  // Load food menu
  useEffect(() => {
    fetch('http://localhost:5000/api/foods')
      .then(response => response.json())
      .then(data => {
        const updatedFoods = data.map(food => ({
    ...food,
    image: food.image
        ? `http://localhost:5000${food.image}`
        : ({
            1: '/images/burger.jpg',
            2: '/images/pizza.jpg',
            3: '/images/salad.jpg',
            4: '/images/pasta.jpg',
            5: '/images/paneer-tikka.jpg'
        }[food.id] || '/images/default.jpg')
}))
        setFoods(updatedFoods)
      })
      .catch(error => {
        console.error('Food loading error:', error)
      })
  }, [])

  // Load and refresh orders
  useEffect(() => {
    async function fetchOrders() {
      try {
        const response = await fetch('http://localhost:5000/api/orders')
        const data = await response.json()

        if (response.ok) {
          setOrders(data)

          const latestOrder = data.find(
            item => item.table === tableNumber
          )

          if (latestOrder) {
            setOrder(latestOrder)
          }
        }
      } catch (error) {
        console.error('Order loading error:', error)
      }
    }

    fetchOrders()

    const interval = setInterval(fetchOrders, 5000)

    return () => clearInterval(interval)
  }, [])


  // Load already submitted feedback from database
  useEffect(() => {
    async function fetchFeedback() {
      try {
        const response = await fetch('http://localhost:5000/api/feedback')
        const data = await response.json()

        if (response.ok) {
          const submitted = {}

          data.forEach(item => {
            submitted[item.order_id] = true
          })

          setSubmittedFeedback(submitted)
        }
      } catch (error) {
        console.error('Feedback loading error:', error)
      }
    }

    fetchFeedback()
  }, [])

  function getTableUrl(table) {
    const url = new URL(window.location.href)
    url.searchParams.set('table', table)
    return url.toString()
  }

  function addToCart(food) {
    if (!food.available) return

    setCart(previous => ({
      ...previous,
      [food.id]: (previous[food.id] || 0) + 1
    }))
  }

  function removeFromCart(food) {
    setCart(previous => {
      const updated = { ...previous }

      if (updated[food.id] > 1) {
        updated[food.id]--
      } else {
        delete updated[food.id]
      }

      return updated
    })
  }

  const total = foods.reduce(
    (sum, food) => sum + Number(food.price) * (cart[food.id] || 0),
    0
  )

  const totalItems = Object.values(cart).reduce(
    (sum, quantity) => sum + quantity,
    0
  )
  const filteredFoods = foods
    .filter(food =>
      food.name.toLowerCase().includes(foodSearch.toLowerCase()) &&
      (categoryFilter === 'All' || food.category === categoryFilter) &&
      (
        availabilityFilter === 'All' ||
        (availabilityFilter === 'Available' && food.available === true) ||
        (availabilityFilter === 'Out of Stock' && food.available === false)
      )
    )
    .sort((a, b) => {
      if (priceSort === 'Low') return Number(a.price) - Number(b.price)
      if (priceSort === 'High') return Number(b.price) - Number(a.price)
      return 0
    })
  async function placeOrder() {
    try {
      const newOrder = {
        table: tableNumber,
        items: foods
          .filter(food => cart[food.id] && food.available)
          .map(food => ({
            id: food.id,
            name: food.name,
            quantity: cart[food.id],
            price: food.price
          })),
        total,
        payment_method: paymentMethod
      }

      if (newOrder.items.length === 0) {
        alert('Please add food items to your cart.')
        return
      }

      const response = await fetch('http://localhost:5000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newOrder)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to place order')
      }

      setOrder(data.order)
      setCart({})

      const ordersResponse = await fetch('http://localhost:5000/api/orders')
      const updatedOrders = await ordersResponse.json()

      if (ordersResponse.ok) {
        setOrders(updatedOrders)
      }

      alert('Order placed successfully!')

    } catch (error) {
      console.error('Place Order Error:', error)
      alert(error.message)
    }
  }

  async function handleDemoPayment(orderId) {
    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${orderId}/demo-payment`,
        {
          method: 'POST'
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Payment failed')
      }

      alert('Demo Payment Successful!')

      const ordersResponse = await fetch('http://localhost:5000/api/orders')
      const updatedOrders = await ordersResponse.json()

      if (ordersResponse.ok) {
        setOrders(updatedOrders)
      }

    } catch (error) {
      console.error('Payment Error:', error)
      alert(error.message)
    }
  }
  async function submitFeedback(orderId) {
    try {
      const rating = feedbackRatings[orderId]
      const comment = feedbackComments[orderId] || ''

      if (!rating) {
        alert('Please select a star rating.')
        return
      }

      const response = await fetch('http://localhost:5000/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          order_id: orderId,
          rating: rating,
          comment: comment
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Feedback submission failed')
      }

      setSubmittedFeedback(previous => ({
        ...previous,
        [orderId]: true
      }))

      alert('Thank you! Your feedback has been submitted.')

    } catch (error) {
      console.error('Feedback Error:', error)
      alert(error.message)
    }
  }

  if (showKitchen) {
    return (
      <div>
        <button
          onClick={() => setShowKitchen(false)}
          style={{
            position: 'fixed',
            top: '15px',
            left: '15px',
            zIndex: 99999,
            padding: '14px 22px',
            background: '#172554',
            color: 'white',
            border: '2px solid white',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          ← BACK TO HOME
        </button>

        <Kitchen onBack={() => setShowKitchen(false)} />
      </div>
    )
  }

  if (showWaiter) {
    return <Waiter onBack={() => setShowWaiter(false)} />
  }

  if (showAdmin && !isAdminLoggedIn) {
    return (
        <Login
            onLogin={async (username, password) => {
                try {
                    const response = await fetch(
                        'http://localhost:5000/api/admin/login',
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                username,
                                password
                            })
                        }
                    )

                    const data = await response.json()

                    if (data.success) {
                        localStorage.setItem('adminToken', data.token)
                        setIsAdminLoggedIn(true)
                    } else {
                        alert(data.message || 'Invalid username or password')
                    }

                } catch (error) {
                    console.error('Login Error:', error)
                    alert('Backend server is not responding')
                }
            }}
        />
    )
}

if (showAdmin && isAdminLoggedIn) {
    return (
        <Admin
            onBack={() => {
                setShowAdmin(false)
                setIsAdminLoggedIn(false)
            }}
            foods={foods}
            setFoods={setFoods}
            orders={orders}
            setOrders={setOrders}
        />
    )
}

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f4f6f9',
      color: '#222',
      fontFamily: 'Arial, sans-serif'
    }}>


      {/* Header */}
      <header style={{
        background: '#172554',
        color: 'white',
        padding: '22px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <h1 style={{ margin: 0 }}>🍽️ SmartDine</h1>
          <p style={{ marginBottom: 0 }}>Smart Restaurant Ordering System</p>
        </div>

        <button
          onClick={() => setShowAdmin(true)}
          style={{
            padding: '12px 18px',
            background: '#facc15',
            border: 'none',
            borderRadius: '7px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          Admin Dashboard
        </button>

        <button
          onClick={() => setShowKitchen(true)}
          style={{
            padding: '12px 18px',
            background: '#16a34a',
            color: 'white',
            border: 'none',
            borderRadius: '7px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          👨‍🍳 Kitchen Dashboard
        </button>

        <button
          onClick={() => setShowWaiter(true)}
          style={{
            padding: '12px 18px',
            background: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '7px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          🛎️ Waiter Dashboard
        </button>
      </header>



      <main style={{
        maxWidth: '1100px',
        margin: 'auto',
        padding: '22px'
      }}>

        {/* Welcome Section */}
        <div style={{
          background: 'white',
          padding: '18px',
          borderRadius: '12px',
          marginBottom: '25px'
        }}>
          <h2>Welcome to SmartDine!</h2>
          <p>Table Number: <strong>{tableNumber}</strong></p>
          <p>Scan the table QR code to open the menu.</p>
        </div>

        {/* Latest Order Confirmation */}
        {order && (
          <div style={{
            background: '#dcfce7',
            padding: '18px',
            borderRadius: '10px',
            marginBottom: '22px'
          }}>
            <h2>✅ Order Placed Successfully!</h2>
            <p>Order ID: {order.id}</p>
            <p>Table: {order.table}</p>
            <p>Total: ₹{order.total}</p>

            <div style={{
              background: '#f0fdf4',
              padding: '15px',
              borderRadius: '10px',
              margin: '15px 0'
            }}>
              <h3>
                Order Status: {order.status || 'Pending'}

                {order.status === 'Rejected' && (
                  <div style={{
                    background: '#fee2e2',
                    color: '#991b1b',
                    padding: '12px',
                    borderRadius: '8px',
                    marginTop: '12px'
                  }}>
                    <strong>Order Rejected</strong>
                    <p>
                      Rejection Reason: {order.rejection_reason || 'Reason not provided'}
                    </p>
                  </div>
                )}

              </h3>

              {['Pending', 'Preparing', 'Ready', 'Served'].map((status, index) => {
                const currentStatus = order.status || 'Pending'
                const statusOrder = ['Pending', 'Preparing', 'Ready', 'Served']
                const completed = statusOrder.indexOf(currentStatus) >= index

                return (
                  <p key={status} style={{
                    color: completed ? '#15803d' : '#999',
                    fontWeight: completed ? 'bold' : 'normal'
                  }}>
                    {completed ? '✅' : '○'} {status}
                  </p>
                )
              })}
            </div>

            <button onClick={() => setOrder(null)}>Close</button>
          </div>
        )}

        {/* Food Menu */}
        <h2>Our Food Menu</h2>
        <input
          type="text"
          placeholder="Search food..."
          value={foodSearch}
          onChange={(e) => setFoodSearch(e.target.value)}
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Fast Food">Fast Food</option>
          <option value="Pizza">Pizza</option>
          <option value="Healthy">Healthy</option>
          <option value="Italian">Italian</option>
          <option value="Starter">Starter</option>
        </select>
        <select
          value={priceSort}
          onChange={(e) => setPriceSort(e.target.value)}
        >
          <option value="Default">Sort by Price</option>
          <option value="Low">Price: Low to High</option>
          <option value="High">Price: High to Low</option>
        </select>
        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
        >
          <option value="All">All Foods</option>
          <option value="Available">Available Only</option>
          <option value="Out of Stock">Out of Stock</option>
        </select>
        <button
          onClick={() => {
            setFoodSearch('')
            setCategoryFilter('All')
            setPriceSort('Default')
            setAvailabilityFilter('All')
          }}
        >
          Clear All Filters
        </button>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '18px'
        }}>
          {filteredFoods.length === 0 ? (
            <p style={{
              textAlign: 'center',
              color: '#dc2626',
              fontWeight: 'bold'
            }}>
              No Food Found!
            </p>
          ) :
            filteredFoods.map(food => (
              <div key={food.id} style={{
                background: 'white',
                padding: '20px',
                borderRadius: '12px',
                textAlign: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.07)'
              }}>
                <img
                  src={food.image}
                  alt={food.name}
                  style={{
                    width: '100%',
                    height: '160px',
                    objectFit: 'cover',
                    borderRadius: '10px'
                  }}
                />

                <h3>{food.name}</h3>
                <p>{food.category}</p>
                <h3>₹{food.price}</h3>

                {!food.available && (
                  <p style={{
                    color: '#dc2626',
                    fontWeight: 'bold',
                    background: '#fee2e2',
                    padding: '8px',
                    borderRadius: '6px'
                  }}>
                    OUT OF STOCK
                  </p>
                )}

                <button
                  onClick={() => addToCart(food)}
                  disabled={!food.available}
                  style={{
                    background: food.available ? '#16a34a' : '#9ca3af',
                    color: 'white',
                    padding: '10px 18px',
                    border: 'none',
                    borderRadius: '7px',
                    cursor: food.available ? 'pointer' : 'not-allowed'
                  }}
                >
                  {food.available ? 'Add to Cart' : 'Out of Stock'}
                </button>

                {cart[food.id] > 0 && (
                  <p>Quantity: {cart[food.id]}</p>
                )}
              </div>
            ))}
        </div>

        {/* My Orders Section */}
        <input
          type="text"
          placeholder="Search by Order ID..."
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
        />
        <button onClick={() => setFoodSearch('')}>
          Clear Search
        </button>
        <button onClick={() => setOrderSearch('')}>
          Clear Search
        </button>
        <div style={{
          background: 'white',
          padding: '22px',
          borderRadius: '12px',
          marginTop: '28px'
        }}>
          <h2>📋 My Orders</h2>
          <p>All orders for Table: <strong>{tableNumber}</strong></p>
          <p>
            Total Orders:
            {
              orders.filter(item => item.table === tableNumber).length
            }
          </p>
          <p>
            Total Spent: ₹{
              orders
                .filter(item =>
                  item.table === tableNumber &&
                  item.payment_status === 'Paid'
                )
                .reduce((sum, item) => sum + Number(item.total), 0)
                .toFixed(2)
            }
          </p>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '10px', margin: '10px 0' }}
          >
            <option value="All">All Orders</option>
            <option value="Pending">Pending</option>
            <option value="Preparing">Preparing</option>
            <option value="Ready">Ready</option>
            <option value="Served">Served</option>
            <option value="Rejected">Rejected</option>
          </select>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            style={{ padding: '10px', margin: '10px' }}
          >
            <option value="All">All Dates</option>
            <option value="Today">Today</option>
            <option value="Week">This Week</option>
            <option value="Month">This Month</option>
          </select>
          <button
            onClick={() => {
              setOrderSearch('')
              setStatusFilter('All')
              setDateFilter('All')
            }}
          >
            Clear All Filters
          </button>

          {orders.filter(item => item.table === tableNumber).length === 0 ? (
            <p>You have no previous orders.</p>
          ) : (
            orders
              .filter(item => {
                const orderDate = new Date(item.created_at)
                const today = new Date()

                const weekStart = new Date(today)
                weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7))
                weekStart.setHours(0, 0, 0, 0)

                return (
                  item.table === tableNumber &&
                  item.id.toLowerCase().includes(orderSearch.toLowerCase()) &&
                  (statusFilter === 'All' || item.status === statusFilter) &&
                  (
                    dateFilter === 'All' ||
                    (dateFilter === 'Today' &&
                      orderDate.toDateString() === today.toDateString()) ||
                    (dateFilter === 'Week' && orderDate >= weekStart) ||
                    (dateFilter === 'Month' &&
                      orderDate.getMonth() === today.getMonth() &&
                      orderDate.getFullYear() === today.getFullYear())
                  )
                )
              })
              .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
              .map(item => (
                <div key={item.id} style={{
                  border: '1px solid #ddd',
                  borderRadius: '10px',
                  padding: '16px',
                  marginBottom: '15px'
                }}>
                  <h3>Order ID: {item.id}</h3>

                  <p>
                    Date: {item.created_at
                      ? new Date(item.created_at).toLocaleString()
                      : 'Recently placed'}
                  </p>

                  <div style={{
                    margin: '18px 0',
                    padding: '15px',
                    background: '#f8fafc',
                    borderRadius: '10px'
                  }}>
                    <h4>Order Tracking</h4>

                    {item.status === 'Rejected' ? (
                      <div style={{
                        background: '#fee2e2',
                        color: '#991b1b',
                        padding: '12px',
                        borderRadius: '8px'
                      }}>
                        <strong>Order Rejected</strong>
                        <p>{item.rejection_reason || 'Reason not provided'}</p>
                      </div>
                    ) : (
                      <>
                        <p>
                          Current Status: <strong>{item.status || 'Pending'}</strong>
                        </p>

                        {['Pending', 'Preparing', 'Ready', 'Served'].map((status, index) => {
                          const statusList = ['Pending', 'Preparing', 'Ready', 'Served']
                          const currentIndex = statusList.indexOf(item.status || 'Pending')
                          const completed = index <= currentIndex

                          return (
                            <div key={status} style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              margin: '12px 0',
                              color: completed ? '#15803d' : '#9ca3af',
                              fontWeight: completed ? 'bold' : 'normal'
                            }}>
                              <span style={{
                                width: '25px',
                                height: '25px',
                                borderRadius: '50%',
                                background: completed ? '#dcfce7' : '#e5e7eb',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {completed ? '✓' : index + 1}
                              </span>

                              {status}
                            </div>
                          )
                        })}
                      </>
                    )}
                  </div>

                  <h4>Food Items:</h4>

                  {item.items && item.items.map((food, index) => (
                    <p key={index}>
                      {food.food_name || food.name} × {food.quantity}
                    </p>
                  ))}

                  <h3>Total: ₹{item.total}</h3>
                  <p>
                    Payment Method: <strong>{item.payment_method || 'Cash'}</strong>
                  </p>
                  {item.status === 'Served' && (
                    <div style={{
                      background: '#f8fafc',
                      padding: '15px',
                      borderRadius: '10px',
                      marginTop: '15px'
                    }}>
                      <h3>⭐ Rate Your Experience</h3>

                      {submittedFeedback[item.id] ? (
                        <p style={{ color: '#15803d', fontWeight: 'bold' }}>
                          ✓ Thank you for your feedback!
                        </p>
                      ) : (
                        <>
                          <p>Select your rating:</p>

                          <div style={{ display: 'flex', gap: '8px', fontSize: '28px' }}>
                            {[1, 2, 3, 4, 5].map(star => (
                              <button
                                key={star}
                                onClick={() => setFeedbackRatings(previous => ({
                                  ...previous,
                                  [item.id]: star
                                }))}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  cursor: 'pointer',
                                  fontSize: '28px',
                                  color: star <= (feedbackRatings[item.id] || 0)
                                    ? '#f59e0b'
                                    : '#9ca3af'
                                }}
                              >
                                ★
                              </button>
                            ))}
                          </div>

                          <textarea
                            placeholder="Write your feedback..."
                            value={feedbackComments[item.id] || ''}
                            onChange={e => setFeedbackComments(previous => ({
                              ...previous,
                              [item.id]: e.target.value
                            }))}
                            style={{
                              width: '100%',
                              minHeight: '80px',
                              padding: '10px',
                              marginTop: '12px',
                              borderRadius: '7px',
                              border: '1px solid #ccc',
                              boxSizing: 'border-box'
                            }}
                          />

                          <button
                            onClick={() => submitFeedback(item.id)}
                            style={{
                              background: '#16a34a',
                              color: 'white',
                              padding: '10px 18px',
                              border: 'none',
                              borderRadius: '7px',
                              marginTop: '10px',
                              cursor: 'pointer'
                            }}
                          >
                            Submit Feedback
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  <p>
                    Payment Status: <strong>{item.payment_status || 'Unpaid'}</strong>
                  </p>
                  {item.payment_status === 'Unpaid' &&
                    ['UPI', 'Card'].includes(item.payment_method) && (
                      <button
                        onClick={() => handleDemoPayment(item.id)}
                        style={{
                          padding: '10px 18px',
                          background: '#16a34a',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          marginTop: '10px'
                        }}
                      >
                        Pay Now (Demo)
                      </button>
                    )}



                </div>
              ))
          )}
        </div>

        {/* Shopping Cart */}
        <div style={{
          background: 'white',
          padding: '22px',
          borderRadius: '12px',
          marginTop: '28px'
        }}>
          <h2>🛒 Your Cart</h2>

          {totalItems === 0 ? (
            <p>Your cart is empty.</p>
          ) : (
            foods.filter(food => cart[food.id]).map(food => (
              <div key={food.id} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '12px',
                flexWrap: 'wrap'
              }}>
                <span>{food.name} × {cart[food.id]}</span>

                <div>
                  <button onClick={() => removeFromCart(food)}>−</button>
                  <span style={{ margin: '0 12px' }}>{cart[food.id]}</span>
                  <button
                    onClick={() => addToCart(food)}
                    disabled={!food.available}
                  >
                    +
                  </button>
                </div>

                <strong>₹{food.price * cart[food.id]}</strong>
              </div>
            ))
          )}

          <hr />
          <h3>Total: ₹{total}</h3>
          <h3>Select Payment Method</h3>

          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            style={{
              padding: '12px',
              width: '100%',
              maxWidth: '300px',
              borderRadius: '7px',
              border: '1px solid #ccc',
              marginBottom: '15px'
            }}
          >
            <option value="Cash">Cash</option>
            <option value="UPI">UPI (Demo)</option>
            <option value="Card">Card (Demo)</option>
          </select>
          <button
            onClick={() => setCart({})}
            style={{
              padding: '10px 15px',
              marginRight: '10px'
            }}
          >
            Clear Cart
          </button>

          <button
            onClick={placeOrder}
            disabled={totalItems === 0}
            style={{
              padding: '11px 18px',
              background: '#16a34a',
              color: 'white',
              border: 'none',
              borderRadius: '7px',
              cursor: totalItems === 0 ? 'not-allowed' : 'pointer'
            }}
          >
            Place Order
          </button>
        </div>

        {/* Table QR Codes */}
        <div style={{
          background: 'white',
          padding: '22px',
          borderRadius: '12px',
          marginTop: '28px'
        }}>
          <h2>📱 Table QR Codes</h2>
          <p>Each table has a different QR code.</p>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '20px'
          }}>
            {tables.map(table => (
              <div key={table} style={{
                border: '1px solid #ddd',
                borderRadius: '10px',
                padding: '15px',
                textAlign: 'center'
              }}>
                <h3>{table}</h3>
                <QRCodeSVG value={getTableUrl(table)} size={130} level="H" />
                <br />
                <a href={getTableUrl(table)}>Open Menu</a>
              </div>
            ))}
          </div>
        </div>

      </main>
    </div>
  )
}

export default App
