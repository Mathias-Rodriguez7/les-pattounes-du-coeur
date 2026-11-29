export const sosFormCases = {
	alert: [
		{
			name: 'invalid alert type',
			override: {
				alertType: 'invalid'
			},
			expected: false
		},
		{
			name: 'missing alert type',
			override: { alertType: null },
			expected: false
		},
		{
			name: 'missing cat count',
			override: { catCount: null },
			expected: false
		},
		{
			name: 'missing danger',
			override: { danger: null },
			expected: false
		},
		{
			name: 'optional answers given',
			override: { seenSince: 'FEW_DAYS', approachable: 'no' },
			expected: true
		}
	],

	identity: [
		{
			name: 'missing first name',
			override: {
				firstName: ''
			},
			expected: false
		},
		{
			name: 'missing last name',
			override: {
				lastName: ''
			},
			expected: false
		}
	],

	contact: [
		{
			name: 'invalid email',
			override: {
				email: 'bad-email'
			},
			expected: false
		},
		{
			name: 'email with spaces and uppercase',
			override: { email: '  Jean@Example.COM  ' },
			expected: true
		},
		{
			name: 'invalid phone',
			override: {
				phone: '123'
			},
			expected: false
		}
	],

	description: [
		{
			name: 'description too short',
			override: {
				description: 'short'
			},
			expected: false
		}
	],

	place: [
		{
			name: 'missing postal code',
			override: { postalCode: '' },
			expected: false
		},
		{
			name: 'gps position shared',
			override: { latitude: 43.61, longitude: 3.87 },
			expected: true
		}
	],

	address: [
		{
			name: 'address too short',
			override: {
				address: 'abc'
			},
			expected: false
		}
	]
};
