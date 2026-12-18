import { useState, useEffect } from 'react'

function Admin({ onBack, foods, setFoods, orders, setOrders }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [price, setPrice] = useState('')
  const [image, setImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [editId, setEditId] = useState(null)
  const [paymentFilter, setPaymentFilter] = useState('All')
  const [searchOrder, setSearchOrder] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('All')
  const [feedback, setFeedback] = useState([])
  const [ratingFilter, setRatingFilter] = useState('All')
  const averageRating = feedback.length > 0
    ? (
      feedback.reduce((sum, item) => sum + Number(item.rating), 0)
      / feedback.length
    ).toFixed(1)
    : '0.0'

  useEffect(() => {
    fetch('http://localhost:5000/api/feedback', {
  headers: {
    Authorization: `Bearer ${localStorage.getItem('adminToken')}`
  }
})
      .then(response => response.json())
      .then(data => setFeedback(data))
      .catch(error => console.error('Feedback Fetch Error:', error))
  }, [])




  const today = new Date()
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  const startOfTomorrow = new Date(startOfToday)
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)

  const startOfWeek = new Date(startOfToday)
  const day = startOfWeek.getDay()
  startOfWeek.setDate(
    startOfWeek.getDate() - (day === 0 ? 6 : day - 1)
  )

  const startOfMonth = new Date(
    today.getFullYear(),
    today.getMonth(),
    1
  )

  const filteredOrders = orders.filter(order => {
    const matchesPayment =
      paymentFilter === 'All' ||
      (order.payment_status || 'Unpaid') === paymentFilter

    const search = searchOrder.toLowerCase().trim()

    const matchesSearch =
      (order.id || '').toLowerCase().includes(search) ||
      (order.table_number || order.table || '').toLowerCase().includes(search)

    const matchesStatus =
      statusFilter === 'All' || order.status === statusFilter

    const orderDate = new Date(order.created_at)

    let matchesDate = true

    if (dateFilter === 'Today') {
      matchesDate =
        orderDate >= startOfToday &&
        orderDate < startOfTomorrow
    } else if (dateFilter === 'This Week') {
      matchesDate =
        orderDate >= startOfWeek &&
        orderDate < startOfTomorrow
    } else if (dateFilter === 'This Month') {
      matchesDate =
        orderDate >= startOfMonth &&
        orderDate < startOfTomorrow
    }

    return matchesPayment && matchesSearch &&
      matchesStatus && matchesDate
  })


  const totalOrders = orders.length

  const pendingOrders = orders.filter(
    order => order.status === 'Pending'
  ).length

  const paidOrders = orders.filter(
    order => order.payment_status === 'Paid'
  ).length


  const totalRevenue = orders
    .filter(order => order.payment_status === 'Paid')
    .reduce((sum, order) => sum + Number(order.total || 0), 0)

  const dailyRevenue = orders
    .filter(order => order.payment_status === 'Paid')
    .reduce((result, order) => {
      const date = new Date(order.created_at).toLocaleDateString('en-IN')

      result[date] = (result[date] || 0) + Number(order.total || 0)

      return result
    }, {})

  const bestSellingFoods = {}

  orders.forEach(order => {
    (order.items || []).forEach(item => {
      const foodName = item.food_name || item.name
      const quantity = Number(item.quantity || item.qty || 1)

      if (foodName) {
        bestSellingFoods[foodName] =
          (bestSellingFoods[foodName] || 0) + quantity
      }
    })
  })

  const sortedFoods = Object.entries(bestSellingFoods)
    .sort((a, b) => b[1] - a[1])



  useEffect(() => {
    fetch('http://localhost:5000/api/foods')
      .then(response => response.json())
      .then(data => setFoods(data))
      .catch(error => console.error('Foods loading error:', error))

    async function fetchOrders() {
      try {
        const response = await fetch('http://localhost:5000/api/orders', {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('adminToken')}`
          }
        })
        const data = await response.json()

        if (response.ok) {
          setOrders(data)
        }
      } catch (error) {
        console.error('Orders loading error:', error)
      }
    }

    fetchOrders()
    const interval = setInterval(fetchOrders, 5000)

    return () => clearInterval(interval)
  }, [setFoods, setOrders])

  function resetForm() {
    setName('')
    setCategory('')
    setPrice('')
    setImage(null)
    setImagePreview('')
    setEditId(null)
  }

  async function saveFood(event) {
    event.preventDefault()

    if (!name.trim() || !category.trim() || Number(price) <= 0) {
      alert('Please enter valid food details.')
      return
    }

    const url = editId !== null
      ? `http://localhost:5000/api/foods/${editId}`
      : 'http://localhost:5000/api/foods'

    const formData = new FormData()
    formData.append('name', name.trim())
    formData.append('category', category.trim())
    formData.append('price', Number(price))

    if (image) {
      formData.append('image', image)
    }

    try {
      const token = localStorage.getItem('adminToken')

      const response = await fetch(url, {
        method: editId !== null ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save food')
      }

      if (editId !== null) {
        setFoods(previous =>
          previous.map(food => food.id === editId ? data.food : food)
        )
        alert('Food updated successfully!')
      } else {
        setFoods(previous => [...previous, data.food])
        alert('Food added successfully!')
      }

      resetForm()

    } catch (error) {
      console.error('Save Food Error:', error)
      alert(error.message)
    }
  }

  function editFood(food) {
    console.log("EDIT FOOD DATA:", food)
    setName(food.name)
    setCategory(food.category)
    setPrice(String(food.price))
    setImage(null)

    const defaultImages = {
      1: '/images/burger.jpg',
      2: '/images/pizza.jpg',
      3: '/images/salad.jpg',
      4: '/images/pasta.jpg',
      5: '/images/paneer-tikka.jpg'
    }

    let preview = ''

    if (food.image) {
      preview = food.image.startsWith('http')
        ? food.image
        : food.image.startsWith('/images/')
          ? food.image
          : `http://localhost:5000${food.image}`
    } else {
      preview = defaultImages[food.id] || ''
    }

    setImagePreview(preview)
    setEditId(food.id)
  }

  async function toggleAvailability(id) {
    const food = foods.find(item => item.id === id)
    if (!food) return

    try {
      const response = await fetch(
        `http://localhost:5000/api/foods/${id}/availability`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('adminToken')}`
          },
          body: JSON.stringify({ available: !food.available })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update availability')
      }

      setFoods(previous =>
        previous.map(item => item.id === id ? data.food : item)
      )
    } catch (error) {
      console.error('Availability Error:', error)
      alert('Unable to update food availability.')
    }
  }

  async function deleteFood(id) {
    if (!window.confirm('Are you sure you want to permanently delete this food?')) {
      return
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/foods/${id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${localStorage.getItem('adminToken')}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete food')
      }

      setFoods(previous =>
        previous.filter(item => item.id !== id)
      )

      alert('Food deleted successfully!')

    } catch (error) {
      console.error('Delete Food Error:', error)
      alert(error.message)
    }
  }

  async function updateOrderStatus(order, newStatus) {
    let rejectionReason = ''

    if (newStatus === 'Rejected') {
      rejectionReason = window.prompt(
        'Please enter the reason for rejecting this order:'
      )

      if (!rejectionReason || !rejectionReason.trim()) {
        alert('Rejection reason is required!')
        return
      }
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/orders/${order.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('adminToken')}`
          },
          body: JSON.stringify({
            status: newStatus,
            rejection_reason: rejectionReason
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Status update failed')
      }

      setOrders(previous =>
        previous.map(item => item.id === order.id ? data.order : item)
      )

      alert('Order status updated successfully!')
    } catch (error) {
      console.error('Status update error:', error)
      alert('Unable to update order status.')
    }
  }
  const printInvoice = (order) => {
    const printWindow = window.open('', '_blank', 'width=700,height=800')

    if (!printWindow) {
      alert('Please allow pop-ups to print the invoice.')
      return
    }

    const escapeHTML = (value) => {
      return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[char]))
    }

    const itemsHTML = (order.items || []).map(item => `
        <tr>
            <td>${escapeHTML(item.food_name || item.name)}</td>
            <td>${escapeHTML(item.quantity)}</td>
            <td>₹${Number(item.price).toFixed(2)}</td>
            <td>₹${(Number(item.price) * Number(item.quantity)).toFixed(2)}</td>
        </tr>
    `).join('')

    const invoiceHTML = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>SmartDine Invoice - ${escapeHTML(order.id)}</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #222;
                }
                h1, h2 {
                    text-align: center;
                }
                .details {
                    margin: 25px 0;
                    line-height: 1.8;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                }
                th, td {
                    border: 1px solid #ccc;
                    padding: 10px;
                    text-align: left;
                }
                th {
                    background: #f2f2f2;
                }
                .total {
                    text-align: right;
                    margin-top: 20px;
                    font-size: 20px;
                    font-weight: bold;
                }
                .footer {
                    text-align: center;
                    margin-top: 50px;
                }
            </style>
        </head>
        <body>
            <h1>SmartDine</h1>
            <h2>Order Invoice</h2>

            <div class="details">
                <strong>Order ID:</strong> ${escapeHTML(order.id)}<br>
                <strong>Table:</strong> ${escapeHTML(order.table_number || order.table)}<br>
                <strong>Date:</strong> ${escapeHTML(
      order.created_at
        ? new Date(order.created_at).toLocaleString()
        : 'Not Available'
    )}<br>
                <strong>Payment Method:</strong> ${escapeHTML(order.payment_method || 'Cash')}<br>
                <strong>Payment Status:</strong> ${escapeHTML(order.payment_status || 'Unpaid')}<br>
                <strong>Transaction ID:</strong> ${escapeHTML(order.transaction_id || 'Not Available')}
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Food Item</th>
                        <th>Quantity</th>
                        <th>Price</th>
                        <th>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHTML}
                </tbody>
            </table>

            <div class="total">
                Total: ₹${Number(order.total).toFixed(2)}
            </div>

            <div class="footer">
                <p>Thank you for visiting SmartDine!</p>
            </div>
        </body>
        </html>
    `

    printWindow.document.write(invoiceHTML)
    printWindow.document.close()

    printWindow.onload = () => {
      printWindow.print()
    }
  }
  const inputStyle = {
    width: '100%',
    padding: '12px',
    margin: '7px 0 15px',
    border: '1px solid #ccc',
    borderRadius: '7px',
    boxSizing: 'border-box'
  }

  const buttonStyle = {
    padding: '9px 14px',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer'
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f4f6f9',
      padding: '25px',
      color: '#222'
    }}>
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h1>SmartDine Admin</h1>

        <button
          onClick={onBack}
          style={{ ...buttonStyle, background: '#222', color: 'white' }}
        >
          Back to Website
        </button>
      </header>

      <h2>Food Management</h2>
      <p>Add, edit and manage your restaurant food items.</p>

      <div style={{
        background: 'white',
        padding: '22px',
        borderRadius: '12px',
        marginTop: '20px'
      }}>
        <h2>{editId !== null ? 'Edit Food Item' : 'Add New Food Item'}</h2>

        <form onSubmit={saveFood}>
          <label>Food Name</label>
          <input
            style={inputStyle}
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Enter food name"
            required
          />

          <label>Category</label>
          <input
            style={inputStyle}
            value={category}
            onChange={e => setCategory(e.target.value)}
            placeholder="Example: Fast Food"
            required
          />

          <label>Price (₹)</label>
          <input
            style={inputStyle}
            type="number"
            min="1"
            value={price}
            onChange={e => setPrice(e.target.value)}
            placeholder="Enter price"
            required
          />

          <label>Food Image</label>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const file = e.target.files[0]

              if (!file) return

              const allowedTypes = [
                'image/jpeg',
                'image/png',
                'image/webp'
              ]

              if (!allowedTypes.includes(file.type)) {
                alert('Only JPG, PNG and WEBP images are allowed')
                e.target.value = ''
                return
              }

              if (file.size > 2 * 1024 * 1024) {
                alert('Image size must be below 2 MB')
                e.target.value = ''
                return
              }

              setImage(file)
              setImagePreview(URL.createObjectURL(file))
            }}
          />
          {imagePreview && (
            <img
              src={imagePreview}
              alt="Food Preview"
              style={{
                width: '120px',
                height: '100px',
                objectFit: 'cover',
                borderRadius: '8px',
                marginTop: '10px'
              }}
            />
          )}
          <button
            type="submit"
            style={{ ...buttonStyle, background: '#16a34a', color: 'white' }}
          >
            {editId !== null ? 'Update Food' : 'Add Food'}
          </button>

          {editId !== null && (
            <button
              type="button"
              onClick={resetForm}
              style={{ ...buttonStyle, marginLeft: '10px' }}
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <div style={{
        background: 'white',
        padding: '22px',
        borderRadius: '12px',
        marginTop: '25px',
        overflowX: 'auto'
      }}>
        <h2>Food Items ({foods.length})</h2>

        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          minWidth: '650px'
        }}>
          <thead>
            <tr style={{ background: '#eee', textAlign: 'left' }}>
              <th style={{ padding: '12px' }}>Food Name</th>
              <th style={{ padding: '12px' }}>Category</th>
              <th style={{ padding: '12px' }}>Price</th>
              <th style={{ padding: '12px' }}>Availability</th>
              <th style={{ padding: '12px' }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {foods.map(food => (
              <tr key={food.id}>
                <td style={{ padding: '12px' }}>{food.name}</td>
                <td style={{ padding: '12px' }}>{food.category}</td>
                <td style={{ padding: '12px' }}>₹{food.price}</td>

                <td style={{ padding: '12px' }}>
                  <button
                    onClick={() => toggleAvailability(food.id)}
                    style={{
                      ...buttonStyle,
                      background: food.available ? '#dcfce7' : '#fee2e2'
                    }}
                  >
                    {food.available ? 'Available' : 'Out of Stock'}
                  </button>
                </td>

                <td style={{ padding: '12px' }}>
                  <button
                    onClick={() => editFood(food)}
                    style={{
                      ...buttonStyle,
                      background: '#dbeafe',
                      marginRight: '7px'
                    }}
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => deleteFood(food.id)}
                    style={{ ...buttonStyle, background: '#fee2e2' }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{
        background: 'white',
        padding: '22px',
        borderRadius: '12px',
        marginTop: '25px',
        overflowX: 'auto'
      }}>

        {/* Dashboard Summary Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '15px',
          marginTop: '25px'
        }}>
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '12px',
            borderLeft: '5px solid #2563eb'
          }}>
            <h3>Total Orders</h3>
            <h2>{totalOrders}</h2>
          </div>

          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '12px',
            borderLeft: '5px solid #f59e0b'
          }}>
            <h3>Pending Orders</h3>
            <h2>{pendingOrders}</h2>
          </div>

          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '12px',
            borderLeft: '5px solid #16a34a'
          }}>
            <h3>Paid Orders</h3>
            <h2>{paidOrders}</h2>
          </div>

          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '12px',
            borderLeft: '5px solid #7c3aed'
          }}>
            <h3>Total Revenue</h3>
            <h2>₹{totalRevenue.toFixed(2)}</h2>
          </div>
        </div>

        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          marginBottom: '20px'
        }}>
          <h2>Best-Selling Food Report</h2>

          {sortedFoods.length === 0 ? (
            <p>No food orders available.</p>
          ) : (
            sortedFoods.map(([foodName, quantity], index) => (
              <div
                key={foodName}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px',
                  borderBottom: '1px solid #eee'
                }}
              >
                <strong>{index + 1}. {foodName}</strong>
                <strong>{quantity} sold</strong>
              </div>
            ))
          )}
        </div>

        <h2>Order Management ({orders.length})</h2>

        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '12px',
          marginBottom: '20px'
        }}>
          {/* Feedback Summary */}
          <div style={{
            display: 'flex',
            gap: '20px',
            flexWrap: 'wrap',
            marginTop: '20px',
            marginBottom: '20px'
          }}>
            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '12px',
              flex: 1,
              minWidth: '180px'
            }}>
              <h3>Total Reviews</h3>
              <h2>{feedback.length}</h2>
            </div>

            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '12px',
              flex: 1,
              minWidth: '180px'
            }}>
              <h3>Average Rating</h3>
              <h2>⭐ {averageRating} / 5</h2>
            </div>
          </div>
          <h2>Daily Revenue Report</h2>

          {Object.entries(dailyRevenue).length === 0 ? (
            <p>No paid orders available.</p>
          ) : (
            Object.entries(dailyRevenue).map(([date, amount]) => (
              <div
                key={date}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '10px',
                  borderBottom: '1px solid #eee'
                }}
              >
                <strong>{date}</strong>
                <strong>₹{amount.toFixed(2)}</strong>
              </div>
            ))
          )}
        </div>


        <div style={{ margin: '10px 0 15px' }}>
          <label><strong>Order Status: </strong></label>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #ccc',
              marginLeft: '8px'
            }}
          >
            <option value="All">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Preparing">Preparing</option>
            <option value="Ready">Ready</option>
            <option value="Served">Served</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div style={{ margin: '10px 0 15px' }}>
          <label><strong>Order Date: </strong></label>

          <select
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #ccc',
              marginLeft: '8px'
            }}
          >
            <option value="All">All Time</option>
            <option value="Today">Today</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
          </select>
        </div>


        <input
          type="text"
          placeholder="Search by Order ID or Table Number..."
          value={searchOrder}
          onChange={e => setSearchOrder(e.target.value)}
          style={{
            width: '100%',
            maxWidth: '400px',
            padding: '12px',
            border: '1px solid #ccc',
            borderRadius: '7px',
            margin: '10px 0 15px'
          }}
        />


        <div style={{
          margin: '15px 0',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap'
        }}>
          <label><strong>Payment Filter:</strong></label>

          <select
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
            style={{
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid #ccc'
            }}
          >
            <option value="All">All Payments</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>

        {filteredOrders.length === 0 ? (
          <p>No orders found for this payment filter.</p>
        ) : (
          filteredOrders.map(order => (
            <div
              key={order.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: '10px',
                padding: '15px',
                marginBottom: '15px'
              }}
            >
              <h3>Order ID: {order.id}</h3>
              <button
                onClick={() => printInvoice(order)}
                style={{
                  background: '#2563eb',
                  color: 'white',
                  padding: '10px 16px',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  marginBottom: '12px'
                }}
              >
                🧾 Print Invoice
              </button>
              <p>
                <strong>Table:</strong>{' '}
                {order.table_number || order.table}
              </p>

              {(order.items || []).map((item, index) => (
                <p key={index}>
                  {item.food_name || item.name} × {item.quantity} — ₹
                  {Number(item.price) * Number(item.quantity)}
                </p>
              ))}

              <p><strong>Total: ₹{order.total}</strong></p>
              <p><strong>Payment Method:</strong> {order.payment_method || 'Cash'}</p>
              <p><strong>Payment Status:</strong> {order.payment_status || 'Unpaid'}</p>
              <p><strong>Transaction ID:</strong> {order.transaction_id || 'Not Available'}</p>
              <p><strong>Status:</strong> {order.status}</p>

              {order.rejection_reason && (
                <div style={{
                  background: '#fee2e2',
                  color: '#991b1b',
                  padding: '12px',
                  borderRadius: '8px',
                  margin: '10px 0'
                }}>
                  <strong>Rejection Reason:</strong>
                  <div>{order.rejection_reason}</div>
                </div>
              )}

              <label>Update Order Status:</label>

              <select
                value={order.status}
                onChange={e => updateOrderStatus(order, e.target.value)}
                style={{
                  padding: '9px',
                  marginLeft: '10px',
                  borderRadius: '6px'
                }}
              >
                <option value="Pending">Pending</option>
                <option value="Preparing">Preparing</option>
                <option value="Ready">Ready</option>
                <option value="Served">Served</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          ))
        )}
      </div>

      {/* Customer Feedback Section */}
      <div style={{
        background: 'white',
        padding: '22px',
        borderRadius: '12px',
        marginTop: '25px'
      }}>
        <h2>Customer Feedback ({feedback.length})</h2>
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          style={{
            padding: '10px',
            marginBottom: '15px',
            borderRadius: '6px',
            border: '1px solid #ccc'
          }}
        >
          <option value="All">All Ratings</option>
          <option value="5">5 Star</option>
          <option value="4">4 Star</option>
          <option value="3">3 Star</option>
          <option value="2">2 Star</option>
          <option value="1">1 Star</option>
        </select>

        {feedback.length === 0 ? (
          <p>No customer feedback available.</p>
        ) : (
          feedback
            .filter(item =>
              ratingFilter === 'All' ||
              String(item.rating) === ratingFilter
            )
            .map(item => (
              <div
                key={item.id}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: '10px',
                  padding: '15px',
                  marginBottom: '12px'
                }}
              >
                <h3>Order ID: {item.order_id}</h3>

                <p>
                  <strong>Table:</strong> {item.table_number || 'N/A'}
                </p>

                <p>
                  <strong>Rating:</strong>{' '}
                  {'⭐'.repeat(Number(item.rating))}
                </p>

                <p>
                  <strong>Comment:</strong>{' '}
                  {item.comment || 'No comment provided'}
                </p>

                <p>
                  <strong>Date:</strong>{' '}
                  {new Date(item.created_at).toLocaleString('en-IN')}
                </p>
              </div>
            ))
        )}
      </div>
    </div>
  )
}

export default Admin